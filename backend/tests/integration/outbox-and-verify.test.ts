import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { createApp } from "../../src/app";
import { Discussion } from "../../src/models/Discussion";
import { OutboxJob } from "../../src/models/OutboxJob";
import { Project } from "../../src/models/Project";
import { invalidateProjectCache, invalidateStatsCache } from "../../src/services/cache.service";
import { emailService } from "../../src/services/email.service";
import { jobQueueService } from "../../src/services/jobQueue.service";
import {
  buildSampleProjectInput,
  clearTestDb,
  createAuthenticatedUser,
  startTestDb,
  stopTestDb,
} from "../helpers/db";

const app = createApp();

describe("Outbox queue, split phase content, phase verification, OpenAPI & analytics", () => {
  beforeAll(async () => {
    await startTestDb();
    await Discussion.syncIndexes();
  });

  beforeEach(async () => {
    await clearTestDb();
    await invalidateProjectCache("split-guide", "tiny-http-server");
    await invalidateStatsCache();
  });

  afterAll(async () => {
    vi.restoreAllMocks();
    await stopTestDb();
  });

  it("splits phase markdown out of Project metadata and serves it via GET /api/projects/:slug/phases/:phaseId", async () => {
    const admin = await createAuthenticatedUser({ role: "admin" });
    const createRes = await request(app)
      .post("/api/projects")
      .set("Authorization", admin.bearerHeader)
      .send(buildSampleProjectInput({ slug: "split-guide" }));
    expect(createRes.status).toBe(201);

    const dbDoc = await Project.findOne({ slug: "split-guide" }).lean();
    expect(dbDoc?.phases[0].content).toBeUndefined();

    const detailRes = await request(app).get("/api/projects/split-guide");
    expect(detailRes.status).toBe(200);
    expect(detailRes.body.project.phases[0].content).toBeUndefined();

    const phaseRes = await request(app).get("/api/projects/split-guide/phases/phase-1");
    expect(phaseRes.status).toBe(200);
    expect(phaseRes.body.content).toContain("TCP Socket Listener");
  });

  it("validates and records phase verification reflection and marks phase verified", async () => {
    const learner = await createAuthenticatedUser({ role: "user" });
    const admin = await createAuthenticatedUser({ role: "admin" });

    await request(app)
      .post("/api/projects")
      .set("Authorization", admin.bearerHeader)
      .send(buildSampleProjectInput());

    await request(app)
      .post("/api/projects/tiny-http-server/enroll")
      .set("Authorization", learner.bearerHeader);

    const tooShort = await request(app)
      .post("/api/projects/tiny-http-server/phases/phase-1/verify")
      .set("Authorization", learner.bearerHeader)
      .send({ summary: "done" });
    expect(tooShort.status).toBe(400);

    const lowSubstance = await request(app)
      .post("/api/projects/tiny-http-server/phases/phase-1/verify")
      .set("Authorization", learner.bearerHeader)
      .send({ summary: "ok ok ok ok ok ok ok ok ok ok ok ok ok" });
    expect(lowSubstance.status).toBe(200);
    expect(lowSubstance.body.verified).toBe(false);

    const validVerify = await request(app)
      .post("/api/projects/tiny-http-server/phases/phase-1/verify")
      .set("Authorization", learner.bearerHeader)
      .send({
        summary:
          "Bound a Node.js net.createServer TCP listener on port 8080, buffered socket chunks until CRLF CRLF, and verified request line parsing with curl.",
      });
    expect(validVerify.status).toBe(200);
    expect(validVerify.body.verified).toBe(true);
    expect(validVerify.body.completedPhases[0].verified).toBe(true);
  });

  it("retries failed outbox jobs with backoff, moves exhausted jobs to dead_letter, and supports admin retry", async () => {
    const spy = vi.spyOn(emailService, "sendWelcomeEmail").mockResolvedValue(false);
    // Force RESEND_API_KEY non-empty check by checking env dynamically or testing job transitions:
    const { env } = await import("../../src/config/env");
    const originalKey = env.RESEND_API_KEY;
    env.RESEND_API_KEY = "test-key";

    try {
      await jobQueueService.enqueue(
        "send_welcome_email",
        { to: "builder@example.com", name: "Builder" },
        { idempotencyKey: "welcome-test-1", maxAttempts: 2 }
      );
      // Duplicate idempotency key does not insert a second job
      await jobQueueService.enqueue(
        "send_welcome_email",
        { to: "builder@example.com", name: "Builder" },
        { idempotencyKey: "welcome-test-1", maxAttempts: 2 }
      );
      expect(await OutboxJob.countDocuments()).toBe(1);

      await jobQueueService.processDueJobs(5);
      const afterAttempt1 = await OutboxJob.findOne().lean();
      expect(afterAttempt1?.status).toBe("pending");
      expect(afterAttempt1?.attempts).toBe(1);

      // Make nextRunAt immediate to simulate backoff expiry
      await OutboxJob.updateOne({ _id: afterAttempt1?._id }, { $set: { nextRunAt: new Date(0) } });
      await jobQueueService.processDueJobs(5);

      const afterAttempt2 = await OutboxJob.findOne().lean();
      expect(afterAttempt2?.status).toBe("dead_letter");
      expect(spy).toHaveBeenCalledTimes(2);

      const admin = await createAuthenticatedUser({ role: "admin" });
      const metricsRes = await request(app)
        .get("/api/admin/metrics")
        .set("Authorization", admin.bearerHeader);
      expect(metricsRes.status).toBe(200);
      expect(metricsRes.headers["x-request-id"]).toBeTruthy();
      expect(metricsRes.body.queue.deadLetter).toBe(1);

      spy.mockResolvedValue(true);
      const retryRes = await request(app)
        .post(`/api/admin/jobs/${afterAttempt2?._id.toString()}/retry`)
        .set("Authorization", admin.bearerHeader);
      expect(retryRes.status).toBe(200);

      await jobQueueService.processDueJobs(5);
      const completedJob = await OutboxJob.findOne().lean();
      expect(completedJob?.status).toBe("completed");
    } finally {
      env.RESEND_API_KEY = originalKey;
    }
  });

  it("exposes OpenAPI docs, deduplicates analytics events, and runs $text discussion search", async () => {
    const docsJson = await request(app).get("/api/docs/openapi.json");
    expect(docsJson.status).toBe(200);
    expect(docsJson.body.openapi).toBe("3.0.3");
    expect(docsJson.body.paths["/api/projects/{slug}/phases/{phaseId}"]).toBeDefined();

    const ev1 = await request(app).post("/api/analytics/events").send({ name: "sample_opened", projectSlug: "tiny-http-server" });
    expect(ev1.status).toBe(202);
    expect(ev1.body.deduplicated).toBeUndefined();

    const ev2 = await request(app).post("/api/analytics/events").send({ name: "sample_opened", projectSlug: "tiny-http-server" });
    expect(ev2.status).toBe(202);
    expect(ev2.body.deduplicated).toBe(true);

    const author = await createAuthenticatedUser();
    await request(app)
      .post("/api/discussions")
      .set("Authorization", author.bearerHeader)
      .send({
        title: "Handling partial socket reads cleanly",
        content: "Buffering incoming TCP packets until the CRLF boundary resolves partial frame splits.",
        category: "architecture",
      });

    const searchRes = await request(app).get("/api/discussions?q=sockets");
    expect(searchRes.status).toBe(200);
    expect(searchRes.body.discussions).toHaveLength(1);
  });
});
