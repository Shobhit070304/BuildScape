import { Types } from "mongoose";
import { feedbackRepository } from "../repositories/feedback.repository";
import { progressRepository } from "../repositories/progress.repository";
import { emailService } from "./email.service";
import { projectsService } from "./projects.service";
import { HttpError } from "./httpError";
import { notificationService } from "./notification.service";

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
    if (!input || typeof input !== "object") throw new HttpError(400, "Issue details are required");
    const { category, message } = input as Record<string, unknown>;
    if (typeof category !== "string" || !categories.includes(category as typeof categories[number])) {
      throw new HttpError(400, "Choose a valid issue category");
    }
    if (typeof message !== "string" || !message.trim() || message.trim().length > 2000) {
      throw new HttpError(400, "Describe the issue in 1–2,000 characters");
    }
    const phaseTitle = project.phases.find((phase) => phase.id === phaseId)!.title;
    return feedbackRepository.createIssue({
      userId, projectId: project._id, phaseId, phaseTitle, category: category as typeof categories[number], message: message.trim(),
    });
  },

  async listIssues(status: unknown) {
    if (status !== undefined && (typeof status !== "string" || !statuses.includes(status as typeof statuses[number]))) {
      throw new HttpError(400, "Choose a valid issue status");
    }
    return feedbackRepository.listIssues(status as typeof statuses[number] | undefined);
  },

  async listUserIssues(userId: string) {
    return feedbackRepository.listUserIssues(userId);
  },

  async updateIssueStatus(id: string, status: unknown) {
    if (!Types.ObjectId.isValid(id)) throw new HttpError(404, "Issue not found");
    if (typeof status !== "string" || !statuses.includes(status as typeof statuses[number])) {
      throw new HttpError(400, "Choose a valid issue status");
    }
    const issue = await feedbackRepository.updateIssueStatus(new Types.ObjectId(id), status as typeof statuses[number]);
    if (!issue) throw new HttpError(404, "Issue not found");

    if (status === "resolved") {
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
        void notificationService
          .create({
            userId: reporter._id,
            type: "issue_resolved",
            title: "Curriculum issue resolved",
            message: `Your report on ${projectTitle} (${issue.phaseTitle}) was marked as resolved.`,
            link: projectSlug ? `/projects/${projectSlug}` : "/profile",
          })
          .catch(() => undefined);

        if (reporter.email && reporter.emailNotifications !== false) {
          void emailService
            .sendIssueResolvedEmail({
              to: reporter.email,
              recipientName: reporter.name || "Builder",
              projectTitle,
              projectSlug,
              phaseTitle: issue.phaseTitle,
            })
            .catch(() => undefined);
        }
      }
    }

    return issue;
  },
};
