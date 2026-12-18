import { getApiUrl, request } from "./client";
import type {
  AuthUser,
  NotificationItem,
  PublicUserProfile,
  PublicUserProject,
  PublicUserStats,
  UserActivityResponse,
  UserSessionItem,
} from "./types";

export const authApi = {
  getAuthProviders: () =>
    request<{ providers: { google: boolean; github: boolean } }>("/api/auth/providers"),

  getGitHubAuthUrl: (next = "/profile", mode: "login" | "link" = "login") =>
    `${getApiUrl()}/api/auth/github?next=${encodeURIComponent(next)}&mode=${mode}`,

  googleLogin: (credential: string) =>
    request<{ user: AuthUser; isNew?: boolean }>("/api/auth/google", {
      method: "POST",
      body: JSON.stringify({ credential }),
    }),

  linkGoogleAccount: (credential: string) =>
    request<{ user: AuthUser }>("/api/auth/google/link", {
      method: "POST",
      body: JSON.stringify({ credential }),
    }),

  unlinkAuthProvider: (provider: "google" | "github") =>
    request<{ user: AuthUser }>(`/api/auth/providers/${encodeURIComponent(provider)}`, {
      method: "DELETE",
    }),

  logout: () =>
    request<{ success: boolean; message: string }>("/api/auth/logout", {
      method: "POST",
    }),

  logoutAll: () =>
    request<{ success: boolean; message: string }>("/api/auth/logout-all", {
      method: "POST",
    }),

  getSessions: () => request<{ sessions: UserSessionItem[] }>("/api/auth/sessions"),

  revokeSession: (sessionId: string) =>
    request<{ success: boolean; revokedCurrent: boolean }>(
      `/api/auth/sessions/${encodeURIComponent(sessionId)}`,
      { method: "DELETE" }
    ),

  exportAccountData: async (): Promise<void> => {
    const res = await fetch(`${getApiUrl()}/api/auth/export`, {
      method: "GET",
      credentials: "include",
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({ message: res.statusText }));
      throw new Error(err.message ?? err.error ?? "Could not export account data");
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "buildscape-account-export.json";
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  },

  deleteAccount: (confirmation: string) =>
    request<{ success: boolean; message: string }>("/api/auth/account", {
      method: "DELETE",
      body: JSON.stringify({ confirmation }),
    }),

  getMe: () => request<{ user: AuthUser }>("/api/auth/me"),

  updateUsername: (username: string) =>
    request<{ username: string }>("/api/auth/username", {
      method: "PUT",
      body: JSON.stringify({ username }),
    }),

  updateProfile: (data: {
    name?: string;
    bio?: string;
    location?: string;
    githubUrl?: string;
    twitterUrl?: string;
    portfolioUrl?: string;
    linkedinUrl?: string;
    skills?: string[];
    emailNotifications?: boolean;
  }) =>
    request<{ user: AuthUser }>("/api/auth/profile", {
      method: "PUT",
      body: JSON.stringify(data),
    }),

  getNotifications: () =>
    request<{ unreadCount: number; notifications: NotificationItem[] }>("/api/notifications"),

  markNotificationRead: (id: string) =>
    request<{ success: boolean }>(`/api/notifications/${encodeURIComponent(id)}/read`, {
      method: "PATCH",
    }),

  markAllNotificationsRead: () =>
    request<{ success: boolean }>("/api/notifications/read-all", {
      method: "POST",
    }),

  submitSupport: (data: { name: string; email: string; subject: string; message: string }) =>
    request<{ success: boolean; message: string }>("/api/support", {
      method: "POST",
      body: JSON.stringify(data),
    }),

  getPublicProfile: (username: string) =>
    request<{
      profile: PublicUserProfile;
      stats: PublicUserStats;
      projects: PublicUserProject[];
    }>(`/api/users/${encodeURIComponent(username)}`),

  getUserActivity: (username: string) =>
    request<UserActivityResponse>(`/api/users/${encodeURIComponent(username)}/activity`),
};
