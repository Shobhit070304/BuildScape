import { Types } from "mongoose";
import { env } from "../config/env";
import { logger } from "../lib/logger";
import { OutboxJob, type OutboxJobType } from "../models/OutboxJob";
import type { NotificationType } from "../models/Notification";
import { emailService } from "./email.service";
import { notificationService } from "./notification.service";

const POLL_INTERVAL_MS = 5_000;
const BASE_BACKOFF_MS = 2_000;
const MAX_BACKOFF_MS = 15 * 60 * 1_000;

let workerTimer: ReturnType<typeof setInterval> | null = null;
let processingCycle = false;

async function runEmailOrSkip(action: () => Promise<boolean>, jobType: string): Promise<void> {
  if (!env.RESEND_API_KEY) {
    logger.debug({ jobType }, "outbox_email_skipped_no_resend_key");
    return;
  }
  const delivered = await action();
  if (!delivered) {
    throw new Error(`Email delivery failed for job type "${jobType}"`);
  }
}

async function executeJob(type: OutboxJobType, payload: Record<string, unknown>): Promise<void> {
  switch (type) {
    case "send_welcome_email":
      await runEmailOrSkip(
        () => emailService.sendWelcomeEmail({ to: String(payload.to), name: String(payload.name) }),
        type
      );
      return;
    case "send_reply_email":
      await runEmailOrSkip(
        () =>
          emailService.sendDiscussionReplyEmail({
            to: String(payload.to),
            recipientName: String(payload.recipientName),
            replierName: String(payload.replierName),
            discussionTitle: String(payload.discussionTitle),
            discussionId: String(payload.discussionId),
            replySnippet: String(payload.replySnippet),
          }),
        type
      );
      return;
    case "send_solution_email":
      await runEmailOrSkip(
        () =>
          emailService.sendAcceptedSolutionEmail({
            to: String(payload.to),
            recipientName: String(payload.recipientName),
            discussionTitle: String(payload.discussionTitle),
            discussionId: String(payload.discussionId),
          }),
        type
      );
      return;
    case "send_issue_resolved_email":
      await runEmailOrSkip(
        () =>
          emailService.sendIssueResolvedEmail({
            to: String(payload.to),
            recipientName: String(payload.recipientName),
            projectTitle: String(payload.projectTitle),
            projectSlug: payload.projectSlug ? String(payload.projectSlug) : undefined,
            phaseTitle: String(payload.phaseTitle),
          }),
        type
      );
      return;
    case "create_notification":
      await notificationService.create({
        userId: String(payload.userId),
        type: String(payload.type) as NotificationType,
        title: String(payload.title),
        message: String(payload.message),
        link: String(payload.link),
      });
      return;
    case "revalidate_frontend": {
      if (!env.FRONTEND_REVALIDATE_URL || !env.REVALIDATE_SECRET) {
        logger.debug("outbox_revalidate_skipped_unconfigured");
        return;
      }
      const res = await fetch(env.FRONTEND_REVALIDATE_URL, {
        method: "POST",
        signal: AbortSignal.timeout(8_000),
        headers: {
          "Content-Type": "application/json",
          "x-revalidate-secret": env.REVALIDATE_SECRET,
        },
        body: JSON.stringify({
          slug: payload.slug ? String(payload.slug) : undefined,
          tags: Array.isArray(payload.tags) ? payload.tags : ["projects"],
        }),
      });
      if (!res.ok) {
        throw new Error(`Frontend revalidation returned HTTP ${res.status}`);
      }
      return;
    }
  }
}

export const jobQueueService = {
  async enqueue(
    type: OutboxJobType,
    payload: Record<string, unknown>,
    options?: { idempotencyKey?: string; maxAttempts?: number }
  ): Promise<void> {
    const maxAttempts = options?.maxAttempts ?? 5;
    if (options?.idempotencyKey) {
      await OutboxJob.updateOne(
        { idempotencyKey: options.idempotencyKey },
        {
          $setOnInsert: {
            type,
            payload,
            idempotencyKey: options.idempotencyKey,
            status: "pending",
            attempts: 0,
            maxAttempts,
            nextRunAt: new Date(),
          },
        },
        { upsert: true }
      );
    } else {
      await OutboxJob.create({
        type,
        payload,
        status: "pending",
        attempts: 0,
        maxAttempts,
        nextRunAt: new Date(),
      });
    }

    if (env.NODE_ENV !== "test") {
      setImmediate(() => {
        void this.processDueJobs(5);
      });
    }
  },

  async processDueJobs(limit = 10): Promise<{ processed: number; completed: number; failed: number }> {
    if (processingCycle) return { processed: 0, completed: 0, failed: 0 };
    processingCycle = true;
    let processed = 0;
    let completed = 0;
    let failed = 0;

    try {
      while (processed < limit) {
        const now = new Date();
        const job = await OutboxJob.findOneAndUpdate(
          { status: "pending", nextRunAt: { $lte: now } },
          { $set: { status: "processing" }, $inc: { attempts: 1 } },
          { sort: { nextRunAt: 1 }, returnDocument: "after" }
        );
        if (!job) break;

        processed += 1;
        try {
          await executeJob(job.type, (job.payload ?? {}) as Record<string, unknown>);
          job.status = "completed";
          job.completedAt = new Date();
          job.lastError = undefined;
          await job.save();
          completed += 1;
        } catch (error) {
          const message = error instanceof Error ? error.message : String(error);
          job.lastError = message.slice(0, 500);
          if (job.attempts >= job.maxAttempts) {
            job.status = "dead_letter";
            logger.error({ jobId: job._id.toString(), type: job.type, attempts: job.attempts, error: message }, "outbox_job_dead_letter");
          } else {
            const backoffMs = Math.min(MAX_BACKOFF_MS, BASE_BACKOFF_MS * Math.pow(2, Math.max(0, job.attempts - 1)));
            job.status = "pending";
            job.nextRunAt = new Date(Date.now() + backoffMs);
            logger.warn({ jobId: job._id.toString(), type: job.type, attempts: job.attempts, nextRunAt: job.nextRunAt }, "outbox_job_retry_scheduled");
          }
          await job.save();
          failed += 1;
        }
      }
    } finally {
      processingCycle = false;
    }

    return { processed, completed, failed };
  },

  startWorker(): void {
    if (workerTimer || env.NODE_ENV === "test") return;
    workerTimer = setInterval(() => {
      void this.processDueJobs(10).catch((err) => {
        logger.error({ err }, "outbox_worker_poll_failed");
      });
    }, POLL_INTERVAL_MS);
    workerTimer.unref();
  },

  stopWorker(): void {
    if (workerTimer) {
      clearInterval(workerTimer);
      workerTimer = null;
    }
  },

  async getQueueStats() {
    const [pending, processing, completed, deadLetter, deadLetterJobs] = await Promise.all([
      OutboxJob.countDocuments({ status: "pending" }),
      OutboxJob.countDocuments({ status: "processing" }),
      OutboxJob.countDocuments({ status: "completed" }),
      OutboxJob.countDocuments({ status: "dead_letter" }),
      OutboxJob.find({ status: "dead_letter" })
        .sort({ updatedAt: -1 })
        .limit(20)
        .select("type attempts maxAttempts lastError updatedAt")
        .lean(),
    ]);

    return {
      pending,
      processing,
      completed,
      deadLetter,
      deadLetterJobs: deadLetterJobs.map((j) => ({
        id: j._id.toString(),
        type: j.type,
        attempts: j.attempts,
        maxAttempts: j.maxAttempts,
        lastError: j.lastError || "",
        updatedAt: j.updatedAt,
      })),
    };
  },

  async retryDeadLetter(jobId: string): Promise<boolean> {
    if (!Types.ObjectId.isValid(jobId)) return false;
    const updated = await OutboxJob.findOneAndUpdate(
      { _id: new Types.ObjectId(jobId), status: "dead_letter" },
      { $set: { status: "pending", attempts: 0, nextRunAt: new Date(), lastError: undefined } },
      { returnDocument: "after" }
    ).lean();
    return Boolean(updated);
  },
};
