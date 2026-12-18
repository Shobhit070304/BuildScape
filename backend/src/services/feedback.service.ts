import { Types } from "mongoose";
import { parseWithZod } from "../lib/validation";
import { reportIssueSchema, updateIssueStatusSchema } from "../schemas";
import { feedbackRepository } from "../repositories/feedback.repository";
import { progressRepository } from "../repositories/progress.repository";
import { jobQueueService } from "./jobQueue.service";
import { projectsService } from "./projects.service";
import { HttpError } from "./httpError";

const categories = ["outdated", "broken", "unclear", "other"] as const;
const statuses = ["open", "in_review", "resolved"] as const;

export const feedbackService = {
  async getPhaseContext(userId: string, slug: string, phaseId: string) {
    const project = await projectsService.getMetadataBySlug(slug);
    if (!project.phases.some((phase) => phase.id === phaseId)) throw new HttpError(404, "Phase not found");
    if (!await progressRepository.findEnrollment(userId, project._id)) {
      throw new HttpError(403, "Enroll in this project to use phase notes and reports");
    }
    return project;
  },

  async getNote(userId: string, slug: string, phaseId: string) {
    const project = await this.getPhaseContext(userId, slug, phaseId);
    const note = await feedbackRepository.getNote(userId, project._id, phaseId);
    return note?.content ?? "";
  },

  async exportProjectNotes(userId: string, slug: string) {
    const project = await projectsService.getMetadataBySlug(slug);
    if (!await progressRepository.findEnrollment(userId, project._id)) {
      throw new HttpError(403, "Enroll in this project to export phase notes");
    }
    const rawNotes = await feedbackRepository.listProjectNotes(userId, project._id);
    const noteByPhase = new Map(rawNotes.map((n) => [n.phaseId, n]));
    const orderedNotes = project.phases
      .map((phase) => {
        const note = noteByPhase.get(phase.id);
        if (!note || !note.content?.trim()) return null;
        return {
          phaseId: phase.id,
          orderIndex: phase.orderIndex,
          phaseTitle: phase.title,
          content: note.content,
          updatedAt: note.updatedAt,
        };
      })
      .filter((item): item is NonNullable<typeof item> => item !== null);

    return {
      projectTitle: project.title,
      projectSlug: project.slug,
      deliverable: project.deliverable ?? "",
      notes: orderedNotes,
    };
  },

  async saveNote(userId: string, slug: string, phaseId: string, value: unknown) {
    const project = await this.getPhaseContext(userId, slug, phaseId);
    if (typeof value !== "string") throw new HttpError(400, "Note content must be text");
    if (value.length > 10000) throw new HttpError(400, "Notes must be 10,000 characters or fewer");
    if (!value.trim()) {
      await feedbackRepository.deleteNote(userId, project._id, phaseId);
      return "";
    }
    await feedbackRepository.saveNote(userId, project._id, phaseId, value);
    return value;
  },

  async reportIssue(userId: string, slug: string, phaseId: string, input: unknown) {
    const project = await this.getPhaseContext(userId, slug, phaseId);
    const { category, message } = parseWithZod(reportIssueSchema, input ?? {});
    const phaseTitle = project.phases.find((phase) => phase.id === phaseId)!.title;
    return feedbackRepository.createIssue({
      userId,
      projectId: project._id,
      phaseId,
      phaseTitle,
      category,
      message,
    });
  },

  async listIssues(status: unknown) {
    const parsedStatus = status === undefined ? undefined : parseWithZod(updateIssueStatusSchema, status);
    return feedbackRepository.listIssues(parsedStatus);
  },

  async listUserIssues(userId: string) {
    return feedbackRepository.listUserIssues(userId);
  },

  async updateIssueStatus(id: string, status: unknown) {
    if (!Types.ObjectId.isValid(id)) throw new HttpError(404, "Issue not found");
    const parsedStatus = parseWithZod(updateIssueStatusSchema, status);
    const issue = await feedbackRepository.updateIssueStatus(new Types.ObjectId(id), parsedStatus);
    if (!issue) throw new HttpError(404, "Issue not found");

    if (parsedStatus === "resolved") {
      const reporter = issue.userId as unknown as {
        _id?: Types.ObjectId;
        name?: string;
        email?: string;
        emailNotifications?: boolean;
      } | null;
      const project = issue.projectId as unknown as { slug?: string; title?: string } | null;

      if (reporter?._id) {
        const projectTitle = project?.title || "BuildScape guide";
        const projectSlug = project?.slug;
        await jobQueueService.enqueue(
          "create_notification",
          {
            userId: reporter._id.toString(),
            type: "issue_resolved",
            title: "Curriculum issue resolved",
            message: `Your report on ${projectTitle} (${issue.phaseTitle}) was marked as resolved.`,
            link: projectSlug ? `/projects/${projectSlug}` : "/profile",
          },
          { idempotencyKey: `issue-resolved-notif:${id}` }
        );

        if (reporter.email && reporter.emailNotifications !== false) {
          await jobQueueService.enqueue(
            "send_issue_resolved_email",
            {
              to: reporter.email,
              recipientName: reporter.name || "Builder",
              projectTitle,
              projectSlug,
              phaseTitle: issue.phaseTitle,
            },
            { idempotencyKey: `issue-resolved-email:${id}` }
          );
        }
      }
    }

    return issue;
  },
};
