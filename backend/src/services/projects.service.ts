import { Types } from "mongoose";
import { runWithOptionalTransaction } from "../config/db";
import { projectRepository } from "../repositories/projects.repository";
import { progressRepository } from "../repositories/progress.repository";
import { ProductEvent } from "../models/ProductEvent";
import { User } from "../models/User";
import { HttpError } from "./httpError";
import { validateProjectInput } from "./projectValidation";
import { feedbackRepository } from "../repositories/feedback.repository";
import {
  cacheAside,
  invalidateProjectCache,
  invalidateProjectCountsCache,
  invalidateStatsCache,
  projectCacheKeys,
} from "./cache.service";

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
      completedPhases: completedPhases.map(({ phaseId, completedAt }) => ({ phaseId, completedAt })),
      completedTasks,
    };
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
      const project = await projectRepository.create(values);
      await Promise.all([invalidateProjectCache(project.slug), invalidateStatsCache()]);
      return project;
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
      const existing = await projectRepository.findBySlug(slug);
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
      const project = await projectRepository.updateBySlug(slug, values);
      await invalidateProjectCache(slug, project.slug);
      return project;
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
        progressRepository.deleteProjectData(project._id, session),
        feedbackRepository.deleteProjectFeedback(project._id, session),
        User.updateMany({ savedProjects: slug }, { $pull: { savedProjects: slug } }, sessionOpts),
      ]);
      return project;
    });

    await Promise.all([invalidateProjectCache(slug), invalidateStatsCache()]);
    return deletedProject;
  },
};
