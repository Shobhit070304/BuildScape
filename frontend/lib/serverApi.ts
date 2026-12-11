import { cache } from "react";
import {
  getApiUrl,
  type ApiProject,
  type DiscussionItem,
  type GlobalReviewItem,
  type PublicUserProfile,
  type PublicUserProject,
  type PublicUserStats,
  type UserActivityResponse,
} from "@/lib/api";

export interface ServerShowcaseItem {
  id: string;
  title: string;
  track: string;
  difficulty: "Beginner" | "Intermediate" | "Advanced";
  description: string;
  authorName: string;
  authorHandle: string;
  authorAvatar?: string;
  timeAgo: string;
  repoUrl: string;
  demoUrl?: string;
  projectSlug: string;
  certificateId?: string;
}

export const fetchGlobalReviewsFromDb = cache(async (): Promise<GlobalReviewItem[]> => {
  try {
    const apiUrl = getApiUrl();
    const res = await fetch(`${apiUrl}/api/reviews`, {
      next: { revalidate: 300 },
    });
    if (!res.ok) return [];
    const data = (await res.json()) as { reviews?: GlobalReviewItem[] };
    return Array.isArray(data.reviews) ? data.reviews : [];
  } catch {
    return [];
  }
});

export const fetchVerifiedShowcasesFromDb = cache(async (): Promise<ServerShowcaseItem[]> => {
  try {
    const apiUrl = getApiUrl();
    const res = await fetch(`${apiUrl}/api/projects/showcases/verified`, {
      next: { revalidate: 120 },
    });
    if (!res.ok) return [];
    const data = (await res.json()) as { showcases?: ServerShowcaseItem[] };
    return Array.isArray(data.showcases) ? data.showcases : [];
  } catch {
    return [];
  }
});

export const fetchInitialDiscussionsFromDb = cache(async (): Promise<{
  discussions: DiscussionItem[];
  projects: ApiProject[];
}> => {
  try {
    const apiUrl = getApiUrl();
    const [discRes, projRes] = await Promise.all([
      fetch(`${apiUrl}/api/discussions?sort=trending`, {
        next: { revalidate: 60 },
      }),
      fetch(`${apiUrl}/api/projects`, {
        next: { revalidate: 300 },
      }),
    ]);

    const discData = discRes.ok ? ((await discRes.json()) as { discussions?: DiscussionItem[] }) : {};
    const projData = projRes.ok ? ((await projRes.json()) as { projects?: ApiProject[] }) : {};

    return {
      discussions: Array.isArray(discData.discussions) ? discData.discussions : [],
      projects: Array.isArray(projData.projects) ? projData.projects : [],
    };
  } catch {
    return { discussions: [], projects: [] };
  }
});

export const fetchPublicProfilePageData = cache(async (username: string): Promise<{
  profile: PublicUserProfile | null;
  stats: PublicUserStats | null;
  projects: PublicUserProject[];
  activity: UserActivityResponse | null;
}> => {
  try {
    const apiUrl = getApiUrl();
    const encoded = encodeURIComponent(username);
    const [profileRes, activityRes] = await Promise.all([
      fetch(`${apiUrl}/api/users/${encoded}`, { next: { revalidate: 60 } }),
      fetch(`${apiUrl}/api/users/${encoded}/activity`, { next: { revalidate: 60 } }),
    ]);

    if (!profileRes.ok) {
      return { profile: null, stats: null, projects: [], activity: null };
    }

    const profileData = (await profileRes.json()) as {
      profile?: PublicUserProfile;
      stats?: PublicUserStats;
      projects?: PublicUserProject[];
    };
    const activityData = activityRes.ok
      ? ((await activityRes.json()) as UserActivityResponse)
      : null;

    return {
      profile: profileData.profile ?? null,
      stats: profileData.stats ?? null,
      projects: Array.isArray(profileData.projects) ? profileData.projects : [],
      activity: activityData,
    };
  } catch {
    return { profile: null, stats: null, projects: [], activity: null };
  }
});
