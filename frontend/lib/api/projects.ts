import { request } from "./client";
import type {
  AdminCurriculumIssue,
  ApiProject,
  AssistantChatMessage,
  CompletedPhaseItem,
  CurriculumIssueCategory,
  EnrolledProjectItem,
  ProjectPayload,
  ProgressResponse,
  UserReportedIssue,
  VerifyPhaseResponse,
} from "./types";

export const projectsApi = {
  getProjects: () => request<{ projects: ApiProject[] }>("/api/projects"),

  getPublicStats: () =>
    request<{
      stats: {
        totalUsers: number;
        totalProjects: number;
        totalEnrollments: number;
        completedEnrollments: number;
      };
    }>("/api/projects/stats/public"),

  getProject: (slug: string) =>
    request<{ project: ApiProject }>(`/api/projects/${encodeURIComponent(slug)}`),

  getProjectPhaseContent: (slug: string, phaseId: string) =>
    request<{ phaseId: string; content: string }>(
      `/api/projects/${encodeURIComponent(slug)}/phases/${encodeURIComponent(phaseId)}`
    ),

  enrollProject: (slug: string) =>
    request<{ enrollment: unknown }>(`/api/projects/${encodeURIComponent(slug)}/enroll`, {
      method: "POST",
    }),

  toggleSaveProject: (slug: string) =>
    request<{ saved: boolean; savedProjects: string[] }>(
      `/api/projects/${encodeURIComponent(slug)}/save`,
      { method: "POST" }
    ),

  getMySavedProjects: () =>
    request<{
      savedProjects: string[];
      projects?: Array<{
        _id: string;
        slug: string;
        title: string;
        track: string;
        difficulty: string;
        estimatedHours: number;
        techStack?: string[];
        tagline?: string;
        category?: string;
      }>;
    }>("/api/projects/my/saved"),

  getProgress: (slug: string) =>
    request<ProgressResponse>(`/api/projects/${encodeURIComponent(slug)}/progress`),

  clearProgress: (slug: string) =>
    request<{ success: boolean }>(`/api/projects/${encodeURIComponent(slug)}/progress`, {
      method: "DELETE",
    }),

  setActivePhase: (slug: string, phaseId: string) =>
    request<{ success: boolean; currentPhaseIndex: number }>(
      `/api/projects/${encodeURIComponent(slug)}/progress/active-phase`,
      { method: "PUT", body: JSON.stringify({ phaseId }) }
    ),

  getPhaseNote: (slug: string, phaseId: string) =>
    request<{ content: string }>(
      `/api/projects/${encodeURIComponent(slug)}/phases/${encodeURIComponent(phaseId)}/note`
    ),

  exportProjectNotes: (slug: string) =>
    request<{
      projectTitle: string;
      projectSlug: string;
      deliverable: string;
      notes: Array<{
        phaseId: string;
        orderIndex: number;
        phaseTitle: string;
        content: string;
        updatedAt?: string;
      }>;
    }>(`/api/projects/${encodeURIComponent(slug)}/notes/export`),

  savePhaseNote: (slug: string, phaseId: string, content: string) =>
    request<{ success: boolean; content: string }>(
      `/api/projects/${encodeURIComponent(slug)}/phases/${encodeURIComponent(phaseId)}/note`,
      { method: "PUT", body: JSON.stringify({ content }) }
    ),

  reportPhaseIssue: (
    slug: string,
    phaseId: string,
    data: { category: CurriculumIssueCategory; message: string }
  ) =>
    request<{ success: boolean; issue: AdminCurriculumIssue }>(
      `/api/projects/${encodeURIComponent(slug)}/phases/${encodeURIComponent(phaseId)}/issues`,
      { method: "POST", body: JSON.stringify(data) }
    ),

  completePhase: (slug: string, phaseId: string) =>
    request<{
      success: boolean;
      currentPhaseIndex?: number;
      completedAt?: string;
      completedPhases?: CompletedPhaseItem[];
      completedTasks?: Record<string, string[]>;
    }>(`/api/projects/${encodeURIComponent(slug)}/phases/${encodeURIComponent(phaseId)}/complete`, {
      method: "POST",
    }),

  verifyPhase: (slug: string, phaseId: string, summary: string) =>
    request<VerifyPhaseResponse>(
      `/api/projects/${encodeURIComponent(slug)}/phases/${encodeURIComponent(phaseId)}/verify`,
      { method: "POST", body: JSON.stringify({ summary }) }
    ),

  uncompletePhase: (slug: string, phaseId: string) =>
    request<{
      success: boolean;
      currentPhaseIndex?: number;
      completedPhases?: CompletedPhaseItem[];
      completedTasks?: Record<string, string[]>;
    }>(`/api/projects/${encodeURIComponent(slug)}/phases/${encodeURIComponent(phaseId)}/complete`, {
      method: "DELETE",
    }),

  toggleTaskProgress: (slug: string, phaseId: string, taskId: string, completed?: boolean) =>
    request<{
      taskId: string;
      phaseId: string;
      completed: boolean;
      completedTasks: string[];
      phaseCompleted: boolean;
    }>(
      `/api/projects/${encodeURIComponent(slug)}/phases/${encodeURIComponent(phaseId)}/tasks/${encodeURIComponent(taskId)}/toggle`,
      { method: "POST", body: JSON.stringify({ completed }) }
    ),

  getEnrolledProjects: () =>
    request<{ enrollments: EnrolledProjectItem[] }>("/api/projects/my/enrolled"),

  getMyIssues: () => request<{ issues: UserReportedIssue[] }>("/api/projects/my/issues"),

  createProject: (project: ProjectPayload) =>
    request<{ success: boolean; project: ApiProject }>("/api/projects", {
      method: "POST",
      body: JSON.stringify(project),
    }),

  updateProject: (slug: string, project: ProjectPayload) =>
    request<{ success: boolean; project: ApiProject }>(`/api/projects/${encodeURIComponent(slug)}`, {
      method: "PUT",
      body: JSON.stringify(project),
    }),

  deleteProject: (slug: string) =>
    request<{ success: boolean; message: string }>(`/api/projects/${encodeURIComponent(slug)}`, {
      method: "DELETE",
    }),

  getAssistantHistory: (projectSlug: string, phaseId: string, taskId: string) =>
    request<{ messages: AssistantChatMessage[] }>(
      `/api/assistant/history/${encodeURIComponent(projectSlug)}/${encodeURIComponent(phaseId)}?taskId=${encodeURIComponent(taskId)}`
    ),

  clearAssistantHistory: (projectSlug: string, phaseId: string, taskId: string) =>
    request<{ success: boolean }>(
      `/api/assistant/history/${encodeURIComponent(projectSlug)}/${encodeURIComponent(phaseId)}?taskId=${encodeURIComponent(taskId)}`,
      { method: "DELETE" }
    ),
};
