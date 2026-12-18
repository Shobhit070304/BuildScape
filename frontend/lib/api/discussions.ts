import { request } from "./client";
import type {
  DiscussionCommentItem,
  DiscussionDetail,
  DiscussionItem,
  GlobalReviewItem,
  GlobalReviewsResponse,
  MyReviewResponse,
} from "./types";

export const discussionsApi = {
  getGlobalReviews: () => request<GlobalReviewsResponse>("/api/reviews"),

  getMyReview: () => request<MyReviewResponse>("/api/reviews/me"),

  submitReview: (data: { rating: number; headline?: string; comment: string }) =>
    request<{ review: GlobalReviewItem }>("/api/reviews", {
      method: "POST",
      body: JSON.stringify(data),
    }),

  deleteReview: () =>
    request<{ success: boolean; message: string }>("/api/reviews", {
      method: "DELETE",
    }),

  getDiscussions: (params?: {
    category?: string;
    projectSlug?: string;
    phaseId?: string;
    authorId?: string;
    sort?: string;
    q?: string;
    page?: number;
    limit?: number;
  }) => {
    const searchParams = new URLSearchParams();
    if (params?.category) searchParams.set("category", params.category);
    if (params?.projectSlug) searchParams.set("projectSlug", params.projectSlug);
    if (params?.phaseId) searchParams.set("phaseId", params.phaseId);
    if (params?.authorId) searchParams.set("authorId", params.authorId);
    if (params?.sort) searchParams.set("sort", params.sort);
    if (params?.q) searchParams.set("q", params.q);
    if (params?.page) searchParams.set("page", String(params.page));
    if (params?.limit) searchParams.set("limit", String(params.limit));
    const qs = searchParams.toString();
    return request<{
      discussions: DiscussionItem[];
      total: number;
      page: number;
      limit: number;
      totalPages: number;
    }>(`/api/discussions${qs ? `?${qs}` : ""}`);
  },

  getDiscussion: (id: string) =>
    request<{ discussion: DiscussionDetail }>(`/api/discussions/${encodeURIComponent(id)}`),

  createDiscussion: (data: {
    title: string;
    content: string;
    category?: string;
    projectSlug?: string;
    phaseId?: string;
  }) =>
    request<{ discussion: DiscussionDetail }>("/api/discussions", {
      method: "POST",
      body: JSON.stringify(data),
    }),

  deleteDiscussion: (id: string) =>
    request<{ success: boolean }>(`/api/discussions/${encodeURIComponent(id)}`, {
      method: "DELETE",
    }),

  toggleUpvoteDiscussion: (id: string) =>
    request<{ hasUpvoted: boolean; upvoteCount: number }>(
      `/api/discussions/${encodeURIComponent(id)}/upvote`,
      { method: "POST" }
    ),

  getDiscussionComments: (discussionId: string) =>
    request<{ comments: DiscussionCommentItem[] }>(
      `/api/discussions/${encodeURIComponent(discussionId)}/comments`
    ),

  createComment: (discussionId: string, data: { content: string; parentId?: string }) =>
    request<{ comment: DiscussionCommentItem }>(
      `/api/discussions/${encodeURIComponent(discussionId)}/comments`,
      { method: "POST", body: JSON.stringify(data) }
    ),

  toggleUpvoteComment: (discussionId: string, commentId: string) =>
    request<{ hasUpvoted: boolean; upvoteCount: number }>(
      `/api/discussions/${encodeURIComponent(discussionId)}/comments/${encodeURIComponent(commentId)}/upvote`,
      { method: "POST" }
    ),

  acceptCommentSolution: (discussionId: string, commentId: string) =>
    request<{ isResolved: boolean; acceptedCommentId: string }>(
      `/api/discussions/${encodeURIComponent(discussionId)}/comments/${encodeURIComponent(commentId)}/accept`,
      { method: "POST" }
    ),

  deleteComment: (discussionId: string, commentId: string) =>
    request<{ success: boolean }>(
      `/api/discussions/${encodeURIComponent(discussionId)}/comments/${encodeURIComponent(commentId)}`,
      { method: "DELETE" }
    ),
};
