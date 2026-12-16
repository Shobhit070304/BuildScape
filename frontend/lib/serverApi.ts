import { cache } from "react";
import {
  getApiUrl,
  type ApiProject,
  type DiscussionItem,
  type GlobalReviewsResponse,
  type PublicUserProfile,
  type PublicUserProject,
  type PublicUserStats,
  type UserActivityResponse,
} from "@/lib/api";

export const fetchGlobalReviewsFromDb = cache(async (): Promise<GlobalReviewsResponse> => {
  try {
    const apiUrl = getApiUrl();
    const res = await fetch(`${apiUrl}/api/reviews`, {
      next: { revalidate: 300 },
    });
    if (!res.ok) return { reviews: [], stats: { averageRating: 0, totalReviews: 0 } };
    const data = (await res.json()) as Partial<GlobalReviewsResponse>;
    const reviews = Array.isArray(data.reviews) ? data.reviews : [];
    const totalReviews = data.stats?.totalReviews ?? reviews.length;
    const averageRating = totalReviews > 0 ? (data.stats?.averageRating ?? 0) : 0;
    return {
      reviews,
      stats: { averageRating, totalReviews },
    };
  } catch {
    return { reviews: [], stats: { averageRating: 0, totalReviews: 0 } };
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
