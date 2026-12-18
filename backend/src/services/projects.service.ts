import { Types } from "mongoose";
import { env } from "../config/env";
import { runWithOptionalTransaction } from "../config/db";
import { parseWithZod } from "../lib/validation";
import { verifyPhaseSchema } from "../schemas";
import { projectRepository } from "../repositories/projects.repository";
import { progressRepository } from "../repositories/progress.repository";
import { ProductEvent } from "../models/ProductEvent";
import type { IProject } from "../models/Project";
import { User } from "../models/User";
import { HttpError } from "./httpError";
import { jobQueueService } from "./jobQueue.service";
import { validateProjectInput } from "./projectValidation";
import { feedbackRepository } from "../repositories/feedback.repository";
import {
  cacheAside,
  invalidateProjectCache,
  invalidateProjectCountsCache,
  invalidateStatsCache,
  projectCacheKeys,
} from "./cache.service";

function stripPhaseMarkdown(input: IProject): IProject {
  return {
    ...input,
    phases: input.phases.map(({ content: _content, ...phaseMeta }) => phaseMeta),
  };
}

function enqueueProjectRevalidation(slug: string): void {
  void jobQueueService
    .enqueue("revalidate_frontend", {
      slug,
      tags: ["projects", `project:${slug}`],
    })
    .catch(() => undefined);
}

async function evaluatePhaseReflection(
  projectTitle: string,
  phaseTitle: string,
  phaseSummary: string,
  summary: string
): Promise<{ passed: boolean; feedback: string }> {
  const words = summary.toLowerCase().match(/[a-z0-9]{2,}/g) ?? [];
  const uniqueWords = new Set(words);
  if (uniqueWords.size < 6) {
    return {
      passed: false,
      feedback: "Write a bit more detail about what you implemented or learned in this phase (at least a couple of concrete sentences).",
    };
  }

  if (env.GROQ_API_KEY) {
    try {
      const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
        method: "POST",
        signal: AbortSignal.timeout(8_000),
        headers: {
          Authorization: `Bearer ${env.GROQ_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: env.GROQ_MODEL,
          temperature: 0.1,
          max_tokens: 180,
          response_format: { type: "json_object" },
          messages: [
            {
              role: "system",
              content:
                'You evaluate whether a software engineering learner wrote a genuine short summary of completing a project phase. Reply strictly as JSON: {"passed": boolean, "feedback": string}. Reject empty filler, spam, or completely unrelated text; accept concise honest explanations of what they built or tested.',
            },
            {
              role: "user",
              content: `Project: ${projectTitle}\nPhase: ${phaseTitle}\nPhase goal: ${phaseSummary}\n\nLearner summary:\n${summary}`,
            },
          ],
        }),
      });
      if (response.ok) {
        const json = (await response.json()) as { choices?: Array<{ message?: { content?: string } }> };
        const raw = json.choices?.[0]?.message?.content;
        if (raw) {
          const parsed = JSON.parse(raw) as { passed?: boolean; feedback?: string };
          if (typeof parsed.passed === "boolean" && typeof parsed.feedback === "string") {
            return { passed: parsed.passed, feedback: parsed.feedback.slice(0, 400) };
          }
        }
      }
    } catch {
      // Fall back cleanly to deterministic validation below.
    }
  }

  return {
    passed: true,
    feedback: `Solid summary for "${phaseTitle}" — phase marked as verified.`,
  };
}

// Project browsing, enrollment, and progress use cases.
export const projectsService = {
  list: async () => {
    const [projects, countsRecord] = await Promise.all([
      cacheAside(projectCacheKeys.list, () => projectRepository.list()),
      cacheAside(projectCacheKeys.counts, () => progressRepository.getEnrollmentCountsByProject(), 60),
    ]);
    return projects.map((project) => ({
      ...project,
      learnerCount: countsRecord[project._id.toString()] || 0,
    }));
  },

  listAllForAdmin: async () => {
    const [projects, countsRecord] = await Promise.all([
      projectRepository.listAll(),
      progressRepository.getEnrollmentCountsByProject(),
    ]);
    return projects.map((project) => ({
      ...project,
      learnerCount: countsRecord[project._id.toString()] || 0,
    }));
  },

  async getBySlugForAdmin(slug: string) {
    const doc = await projectRepository.findBySlugAnyStatus(slug);
    if (!doc) throw new HttpError(404, "Project not found");
    const [countsRecord, phaseContents] = await Promise.all([
      progressRepository.getEnrollmentCountsByProject(),
      projectRepository.findAllPhaseContents(doc._id),
    ]);
    const contentMap = new Map(phaseContents.map((item) => [item.phaseId, item.content]));
    return {
      ...doc,
      phases: (doc.phases ?? []).map((phase) => ({
        ...phase,
        content: contentMap.get(phase.id) ?? phase.content ?? "",
      })),
      learnerCount: countsRecord[doc._id.toString()] || 0,
    };
  },

  async getPhaseContent(slug: string, phaseId: string): Promise<string> {
    return cacheAside(projectCacheKeys.phaseContent(slug, phaseId), async () => {
      const content = await projectRepository.findPhaseContent(slug, phaseId);
      if (content === null) throw new HttpError(404, "Project phase not found");
      return content;
    });
  },

  async getBySlug(slug: string) {
    const [project, countsRecord] = await Promise.all([
      cacheAside(projectCacheKeys.detail(slug), async () => {
        const doc = await projectRepository.findBySlug(slug);
        if (!doc) throw new HttpError(404, "Project not found");
        return doc;
      }),
      cacheAside(projectCacheKeys.counts, () => progressRepository.getEnrollmentCountsByProject(), 60),
    ]);
    return {
      ...project,
      learnerCount: countsRecord[project._id.toString()] || 0,
    };
  },

  async getMetadataBySlug(slug: string) {
    return cacheAside(projectCacheKeys.meta(slug), async () => {
      const doc = await projectRepository.findMetadataBySlug(slug);
      if (!doc) throw new HttpError(404, "Project not found");
      return doc;
    });
  },

  async enroll(userId: string, slug: string) {
    const project = await this.getMetadataBySlug(slug);
    const alreadyEnrolled = await progressRepository.findEnrollment(userId, project._id);
    const enrollment = await progressRepository.enroll(userId, project._id);
    if (!alreadyEnrolled) {
      void ProductEvent.create({ name: "project_enrolled", projectSlug: slug }).catch(() => undefined);
      await invalidateProjectCountsCache();
    }
    return enrollment;
  },

  async completePhase(userId: string, slug: string, phaseId: string) {
    const project = await this.getMetadataBySlug(slug);
    const phaseIndex = project.phases.findIndex((item) => item.id === phaseId);
    if (phaseIndex === -1) throw new HttpError(404, "Phase not found");
    const targetPhase = project.phases[phaseIndex];

    let becameCompleted = false;
    const result = await runWithOptionalTransaction(async (session) => {
      const enrollment = await progressRepository.findEnrollment(userId, project._id, session);
      if (!enrollment) throw new HttpError(403, "Enroll in this project before updating progress");

      await progressRepository.markPhaseComplete(userId, project._id, phaseId, session);

      // When a phase is completed, also mark all tasks of this phase as completed
      if (targetPhase?.tasks && targetPhase.tasks.length > 0) {
        const taskIds = targetPhase.tasks.map((item) => item.id);
        await progressRepository.markAllPhaseTasksComplete(userId, project._id, phaseId, taskIds, session);
      }

      const [completedPhases, completedTasks, updatedEnrollment] = await Promise.all([
        progressRepository.listCompletedPhases(userId, project._id, session),
        progressRepository.listCompletedTasks(userId, project._id, session),
        // Do not auto-switch phase on completion: keep user on current phase
        progressRepository.setCurrentPhase(userId, project._id, phaseIndex, session),
      ]);

      let completedAt = updatedEnrollment?.completedAt;
      if (completedPhases.length >= project.phases.length && project.phases.length > 0 && !completedAt) {
        const completedDoc = await progressRepository.setProjectCompletedIfMissing(
          userId,
          project._id,
          new Date(),
          session
        );
        if (completedDoc?.completedAt) {
          completedAt = completedDoc.completedAt;
          becameCompleted = true;
        }
      }

      return {
        currentPhaseIndex: phaseIndex,
        completedAt,
        completedPhases: completedPhases.map(({ phaseId: id, completedAt: doneAt }) => ({
          phaseId: id,
          completedAt: doneAt,
        })),
        completedTasks,
      };
    });

    if (becameCompleted) {
      await invalidateStatsCache();
    }
    return result;
  },

  async uncompletePhase(userId: string, slug: string, phaseId: string) {
    const project = await this.getMetadataBySlug(slug);
    const phaseIndex = project.phases.findIndex((item) => item.id === phaseId);
    if (phaseIndex === -1) throw new HttpError(404, "Phase not found");

    return runWithOptionalTransaction(async (session) => {
      const enrollment = await progressRepository.findEnrollment(userId, project._id, session);
      if (!enrollment) throw new HttpError(403, "Enroll in this project before updating progress");

      await progressRepository.unmarkPhaseComplete(userId, project._id, phaseId, session);
      // Do not auto-switch phase: keep user on current phase
      const [completedPhases, completedTasks, updatedEnrollment] = await Promise.all([
        progressRepository.listCompletedPhases(userId, project._id, session),
        progressRepository.listCompletedTasks(userId, project._id, session),
        progressRepository.setCurrentPhase(userId, project._id, phaseIndex, session),
      ]);
      // Completion achievements are retained when progress is edited.

      return {
        currentPhaseIndex: phaseIndex,
        completedAt: updatedEnrollment?.completedAt,
        completedPhases: completedPhases.map(({ phaseId: id, completedAt: doneAt }) => ({
          phaseId: id,
          completedAt: doneAt,
        })),
        completedTasks,
      };
    });
  },

  async clearProgress(userId: string, slug: string) {
    const project = await this.getMetadataBySlug(slug);
    await runWithOptionalTransaction(async (session) => {
      const enrollment = await progressRepository.findEnrollment(userId, project._id, session);
      if (!enrollment) throw new HttpError(403, "Enroll in this project before clearing progress");
      await progressRepository.clearPhaseProgress(userId, project._id, session);
      await progressRepository.setCurrentPhase(userId, project._id, 0, session);
      // Deliberately retain completedAt as an earned achievement.
    });
  },

  async toggleTaskProgress(userId: string, slug: string, phaseId: string, taskId: string, completed?: boolean) {
    const project = await this.getMetadataBySlug(slug);
    const phaseIndex = project.phases.findIndex((item) => item.id === phaseId);
    const phase = phaseIndex >= 0 ? project.phases[phaseIndex] : undefined;
    if (!phase) throw new HttpError(404, "Phase not found");

    const phaseTasks = phase.tasks ?? [];
    if (!phaseTasks.some((t) => t.id === taskId)) {
      throw new HttpError(404, "Task not found in this phase");
    }

    let becameCompleted = false;
    const result = await runWithOptionalTransaction(async (session) => {
      const [enrollment, completedTasksMap] = await Promise.all([
        progressRepository.findEnrollment(userId, project._id, session),
        progressRepository.listCompletedTasks(userId, project._id, session),
      ]);
      if (!enrollment) throw new HttpError(403, "Enroll in this project before tracking task progress");

      const currentCompleted = completedTasksMap[phaseId] ?? [];
      const isNowCompleted = completed !== undefined ? completed : !currentCompleted.includes(taskId);
      const completedTasksForPhase = isNowCompleted
        ? Array.from(new Set([...currentCompleted, taskId]))
        : currentCompleted.filter((id) => id !== taskId);

      await progressRepository.toggleMilestoneTask(userId, project._id, phaseId, taskId, isNowCompleted, session);

      let phaseAutoCompleted = false;

      if (
        isNowCompleted &&
        phaseTasks.length > 0 &&
        phaseTasks.every((task) => completedTasksForPhase.includes(task.id))
      ) {
        const completedPhases = await progressRepository.listCompletedPhases(userId, project._id, session);
        const alreadyCompleted = completedPhases.some((item) => item.phaseId === phaseId);
        if (!alreadyCompleted) {
          await progressRepository.markPhaseComplete(userId, project._id, phaseId, session);
          await progressRepository.setCurrentPhase(userId, project._id, phaseIndex, session);
          if (completedPhases.length + 1 >= project.phases.length && project.phases.length > 0) {
            const completedDoc = await progressRepository.setProjectCompletedIfMissing(
              userId,
              project._id,
              new Date(),
              session
            );
            if (completedDoc?.completedAt) becameCompleted = true;
          }
          phaseAutoCompleted = true;
        }
      } else if (!isNowCompleted) {
        await progressRepository.unmarkPhaseComplete(userId, project._id, phaseId, session);
      }

      return {
        taskId,
        phaseId,
        completed: isNowCompleted,
        completedTasks: completedTasksForPhase,
        phaseCompleted: phaseAutoCompleted,
      };
    });

    if (becameCompleted) {
      await invalidateStatsCache();
    }
    return result;
  },

  async getProgress(userId: string, slug: string) {
    const project = await this.getMetadataBySlug(slug);
    const [enrollment, completedPhases, completedTasks] = await Promise.all([
      progressRepository.findEnrollment(userId, project._id),
      progressRepository.listCompletedPhases(userId, project._id),
      progressRepository.listCompletedTasks(userId, project._id),
    ]);
    return {
      enrolled: Boolean(enrollment),
      currentPhaseIndex: enrollment?.currentPhaseIndex ?? 0,
      completedAt: enrollment?.completedAt,
      completedPhases: completedPhases.map(({ phaseId, completedAt, verifiedAt }) => ({
        phaseId,
        completedAt,
        verified: Boolean(verifiedAt),
      })),
      completedTasks,
    };
  },

  async verifyPhase(userId: string, slug: string, phaseId: string, body: unknown) {
    const { summary } = parseWithZod(verifyPhaseSchema, body ?? {});
    const project = await this.getBySlug(slug);
    const phaseIndex = project.phases.findIndex((item) => item.id === phaseId);
    if (phaseIndex === -1) throw new HttpError(404, "Phase not found");
    const targetPhase = project.phases[phaseIndex];

    const existingEnrollment = await progressRepository.findEnrollment(userId, project._id);
    if (!existingEnrollment) throw new HttpError(403, "Enroll in this project before verifying a phase");

    const evaluation = await evaluatePhaseReflection(
      project.title,
      targetPhase.title,
      targetPhase.summary,
      summary
    );
    if (!evaluation.passed) {
      return { verified: false, feedback: evaluation.feedback };
    }

    let becameCompleted = false;
    const progress = await runWithOptionalTransaction(async (session) => {
      await progressRepository.markPhaseVerified(userId, project._id, phaseId, summary, session);
      if (targetPhase.tasks && targetPhase.tasks.length > 0) {
        await progressRepository.markAllPhaseTasksComplete(
          userId,
          project._id,
          phaseId,
          targetPhase.tasks.map((t) => t.id),
          session
        );
      }

      const [completedPhases, completedTasks, updatedEnrollment] = await Promise.all([
        progressRepository.listCompletedPhases(userId, project._id, session),
        progressRepository.listCompletedTasks(userId, project._id, session),
        progressRepository.setCurrentPhase(userId, project._id, phaseIndex, session),
      ]);

      let completedAt = updatedEnrollment?.completedAt;
      if (completedPhases.length >= project.phases.length && project.phases.length > 0 && !completedAt) {
        const completedDoc = await progressRepository.setProjectCompletedIfMissing(
          userId,
          project._id,
          new Date(),
          session
        );
        if (completedDoc?.completedAt) {
          completedAt = completedDoc.completedAt;
          becameCompleted = true;
        }
      }

      return {
        currentPhaseIndex: phaseIndex,
        completedAt,
        completedPhases: completedPhases.map(({ phaseId: id, completedAt: doneAt, verifiedAt }) => ({
          phaseId: id,
          completedAt: doneAt,
          verified: Boolean(verifiedAt),
        })),
        completedTasks,
      };
    });

    if (becameCompleted) {
      await invalidateStatsCache();
    }

    return { verified: true, feedback: evaluation.feedback, ...progress };
  },

  async setCurrentPhase(userId: string, slug: string, phaseId: string) {
    const project = await this.getMetadataBySlug(slug);
    const phaseIndex = project.phases.findIndex((phase) => phase.id === phaseId);
    if (phaseIndex < 0) throw new HttpError(404, "Phase not found");
    const enrollment = await progressRepository.findEnrollment(userId, project._id);
    if (!enrollment) throw new HttpError(403, "Enroll in this project before updating your active phase");
    await progressRepository.setCurrentPhase(userId, project._id, phaseIndex);
    return phaseIndex;
  },

  async getEnrolled(userId: string) {
    const enrollments = await progressRepository.listEnrollments(userId);
    type PopulatedProject = {
      _id: Types.ObjectId;
      slug: string;
      title: string;
      tagline: string;
      track: string;
      difficulty: string;
      estimatedHours: number;
      techStack: string[];
      phases?: { id: string; orderIndex: number; title: string }[];
    };

    const validEnrollments = enrollments.filter((e) => e.projectId != null);
    const projectIds = validEnrollments.map((e) => (e.projectId as unknown as PopulatedProject)._id);
    const allCompletedPhases = await progressRepository.listCompletedPhasesByProjectIds(userId, projectIds);

    const completedByProject = new Map<string, string[]>();
    for (const item of allCompletedPhases) {
      const key = item.projectId.toString();
      const list = completedByProject.get(key);
      if (list) list.push(item.phaseId);
      else completedByProject.set(key, [item.phaseId]);
    }

    return validEnrollments.map((enrollment) => {
      const project = enrollment.projectId as unknown as PopulatedProject;
      const completed = completedByProject.get(project._id.toString()) ?? [];
      const phases = project.phases ?? [];
      const activePhase = phases[enrollment.currentPhaseIndex] ?? phases[0];
      return {
        enrollmentId: enrollment._id,
        enrolledAt: enrollment.enrolledAt,
        updatedAt: enrollment.updatedAt ?? enrollment.enrolledAt,
        completedAt: enrollment.completedAt,
        currentPhaseIndex: enrollment.currentPhaseIndex,
        currentPhaseId: activePhase?.id,
        currentPhaseTitle: activePhase?.title,
        completedCount: completed.length,
        totalPhases: phases.length,
        completedPhases: completed,
        project: {
          _id: project._id,
          slug: project.slug,
          title: project.title,
          tagline: project.tagline,
          track: project.track,
          difficulty: project.difficulty,
          estimatedHours: project.estimatedHours,
          techStack: project.techStack,
        },
      };
    });
  },

  create: async (values: unknown) => {
    validateProjectInput(values);
    try {
      const stripped = stripPhaseMarkdown(values);
      const created = await runWithOptionalTransaction(async (session) => {
        const doc = await projectRepository.create(stripped, session);
        await projectRepository.upsertPhaseContents(doc._id, doc.slug, values.phases, session);
        return doc;
      });
      await Promise.all([invalidateProjectCache(created.slug), invalidateStatsCache()]);
      enqueueProjectRevalidation(created.slug);
      return { ...created, phases: values.phases };
    } catch (error) {
      if ((error as { code?: number }).code === 11000) throw new HttpError(409, "A project with that slug already exists");
      throw error;
    }
  },

  update: async (slug: string, values: unknown) => {
    validateProjectInput(values);
    if (values.slug !== slug) {
      throw new HttpError(400, "Project slug cannot be changed after creation");
    }
    try {
      const existing = await projectRepository.findBySlugAnyStatus(slug);
      if (!existing) throw new HttpError(404, "Project not found");
      const retainedPhaseIds = new Set(values.phases.map((phase) => phase.id));
      const removedPhaseIds = existing.phases
        .map((phase) => phase.id)
        .filter((phaseId) => !retainedPhaseIds.has(phaseId));
      if (removedPhaseIds.length > 0) {
        const [progressCount, noteCount] = await Promise.all([
          progressRepository.countByPhaseIds(existing._id, removedPhaseIds),
          feedbackRepository.countNotesByPhaseIds(existing._id, removedPhaseIds),
        ]);
        if (progressCount > 0 || noteCount > 0) {
          throw new HttpError(409, "A phase with learner progress or private notes cannot be removed. Keep its phase ID or create a new project.");
        }
      }

      const stripped = stripPhaseMarkdown(values);
      const project = await runWithOptionalTransaction(async (session) => {
        const updated = await projectRepository.updateBySlug(slug, stripped, session);
        await Promise.all([
          projectRepository.upsertPhaseContents(existing._id, slug, values.phases, session),
          projectRepository.deleteRemovedPhaseContents(existing._id, Array.from(retainedPhaseIds), session),
        ]);
        return updated;
      });

      await Promise.all([invalidateProjectCache(slug, project.slug), invalidateStatsCache()]);
      enqueueProjectRevalidation(slug);
      return { ...project, phases: values.phases };
    } catch (error) {
      if ((error as { code?: number }).code === 11000) throw new HttpError(409, "A project with that slug already exists");
      throw error;
    }
  },

  delete: async (slug: string) => {
    const deletedProject = await runWithOptionalTransaction(async (session) => {
      const project = await projectRepository.deleteBySlug(slug, session);
      if (!project) throw new HttpError(404, "Project not found");
      const sessionOpts = session ? { session } : {};
      await Promise.all([
        projectRepository.deleteAllPhaseContents(project._id, session),
        progressRepository.deleteProjectData(project._id, session),
        feedbackRepository.deleteProjectFeedback(project._id, session),
        User.updateMany({ savedProjects: slug }, { $pull: { savedProjects: slug } }, sessionOpts),
      ]);
      return project;
    });

    await Promise.all([invalidateProjectCache(slug), invalidateStatsCache()]);
    enqueueProjectRevalidation(slug);
    return deletedProject;
  },
};
