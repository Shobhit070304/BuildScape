import { request } from "./client";
import type {
  AdminCurriculumIssue,
  AdminDiscussionItem,
  AdminMetricsResponse,
  AdminUserItem,
  ApiProject,
  CurriculumIssueStatus,
} from "./types";

export const adminApi = {
  getCurriculumIssues: (status?: CurriculumIssueStatus) =>
    request<{ issues: AdminCurriculumIssue[] }>(
      `/api/admin/curriculum-issues${status ? `?status=${encodeURIComponent(status)}` : ""}`
    ),

  updateCurriculumIssue: (id: string, status: CurriculumIssueStatus) =>
    request<{ success: boolean; issue: AdminCurriculumIssue }>(
      `/api/admin/curriculum-issues/${encodeURIComponent(id)}`,
      { method: "PATCH", body: JSON.stringify({ status }) }
    ),

  getAdminOverview: () =>
    request<{
      stats: {
        totalUsers: number;
        totalEnrollments: number;
        totalProjects: number;
        totalDiscussions: number;
        openIssuesCount: number;
      };
    }>("/api/admin/overview"),

  getAdminMetrics: () => request<AdminMetricsResponse>("/api/admin/metrics"),

  retryAdminJob: (jobId: string) =>
    request<{ success: boolean }>(`/api/admin/jobs/${encodeURIComponent(jobId)}/retry`, {
      method: "POST",
    }),

  getAdminAnalytics: () =>
    request<{ windowDays: number; events: { name: string; projectSlug?: string; count: number }[] }>(
      "/api/admin/analytics"
    ),

  getAdminProjects: () => request<{ projects: ApiProject[] }>("/api/admin/projects"),

  getAdminProject: (slug: string) =>
    request<{ project: ApiProject }>(`/api/admin/projects/${encodeURIComponent(slug)}`),

  getAdminUsers: (params?: { q?: string; page?: number; limit?: number }) => {
    const searchParams = new URLSearchParams();
    if (params?.q) searchParams.set("q", params.q);
    if (params?.page) searchParams.set("page", String(params.page));
    if (params?.limit) searchParams.set("limit", String(params.limit));
    const qs = searchParams.toString();
    return request<{
      users: AdminUserItem[];
      total: number;
      page: number;
      limit: number;
      totalPages: number;
    }>(`/api/admin/users${qs ? `?${qs}` : ""}`);
  },

  toggleAdminUserRole: (userId: string, role: "user" | "admin") =>
    request<{ success: boolean; user: AdminUserItem }>(
      `/api/admin/users/${encodeURIComponent(userId)}/role`,
      { method: "PATCH", body: JSON.stringify({ role }) }
    ),

  getAdminDiscussions: (params?: { category?: string; q?: string; page?: number; limit?: number }) => {
    const searchParams = new URLSearchParams();
    if (params?.category) searchParams.set("category", params.category);
    if (params?.q) searchParams.set("q", params.q);
    if (params?.page) searchParams.set("page", String(params.page));
    if (params?.limit) searchParams.set("limit", String(params.limit));
    const qs = searchParams.toString();
    return request<{
      discussions: AdminDiscussionItem[];
      total: number;
      page: number;
      limit: number;
      totalPages: number;
    }>(`/api/admin/discussions${qs ? `?${qs}` : ""}`);
  },

  deleteAdminDiscussion: (id: string) =>
    request<{ success: boolean; message: string }>(
      `/api/admin/discussions/${encodeURIComponent(id)}`,
      { method: "DELETE" }
    ),
};
