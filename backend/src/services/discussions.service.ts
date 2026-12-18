import { parseWithZod } from "../lib/validation";
import { createCommentSchema, createDiscussionSchema } from "../schemas";
import { discussionsRepository, type ListDiscussionsOptions } from "../repositories/discussions.repository";
import { Discussion } from "../models/Discussion";
import { DiscussionComment } from "../models/DiscussionComment";
import { Project } from "../models/Project";
import { User } from "../models/User";
import { HttpError } from "./httpError";
import { jobQueueService } from "./jobQueue.service";
import type { DiscussionCategory } from "../models/Discussion";

export const discussionsService = {
  async listDiscussions(options: ListDiscussionsOptions, currentUserId?: string) {
    const result = await discussionsRepository.list(options);

    const formatted = result.discussions.map((d) => {
      const author = d.author as unknown as { _id: string; name: string; username?: string; avatar?: string };
      const hasUpvoted = currentUserId
        ? (d.upvotes || []).some((u) => u.toString() === currentUserId)
        : false;

      return {
        id: d._id.toString(),
        title: d.title,
        content: d.content,
        category: d.category,
        projectSlug: d.projectSlug,
        projectTitle: d.projectTitle,
        phaseId: d.phaseId,
        phaseTitle: d.phaseTitle,
        upvoteCount: d.upvoteCount,
        replyCount: d.replyCount,
        views: d.views,
        isResolved: d.isResolved,
        hasUpvoted,
        author: {
          id: author?._id?.toString() || "",
          name: author?.name || "Anonymous",
          username: author?.username || "builder",
          avatar: author?.avatar,
        },
        createdAt: d.createdAt,
        updatedAt: d.updatedAt,
      };
    });

    return {
      ...result,
      discussions: formatted,
    };
  },

  async getDiscussion(id: string, currentUserId?: string) {
    const discussion = await discussionsRepository.findById(id);
    if (!discussion) throw new HttpError(404, "Discussion not found");

    void discussionsRepository.incrementViews(id).catch(() => undefined);

    const author = discussion.author as unknown as { _id: string; name: string; username?: string; avatar?: string; bio?: string };
    const hasUpvoted = currentUserId
      ? (discussion.upvotes || []).some((u) => u.toString() === currentUserId)
      : false;

    return {
      id: discussion._id.toString(),
      title: discussion.title,
      content: discussion.content,
      category: discussion.category,
      projectSlug: discussion.projectSlug,
      projectTitle: discussion.projectTitle,
      phaseId: discussion.phaseId,
      phaseTitle: discussion.phaseTitle,
      upvoteCount: discussion.upvoteCount,
      replyCount: discussion.replyCount,
      views: discussion.views + 1,
      isResolved: discussion.isResolved,
      acceptedCommentId: discussion.acceptedCommentId ? discussion.acceptedCommentId.toString() : null,
      hasUpvoted,
      author: {
        id: author?._id?.toString() || "",
        name: author?.name || "Anonymous",
        username: author?.username || "builder",
        avatar: author?.avatar,
        bio: author?.bio || "",
      },
      createdAt: discussion.createdAt,
      updatedAt: discussion.updatedAt,
    };
  },

  async createDiscussion(
    userId: string,
    data: {
      title: unknown;
      content: unknown;
      category?: unknown;
      projectSlug?: unknown;
      phaseId?: unknown;
    }
  ) {
    const parsed = parseWithZod(createDiscussionSchema, data);
    const title = parsed.title;
    const content = parsed.content;
    const category = (parsed.category ?? "general") as DiscussionCategory;

    let projectSlug: string | undefined;
    let projectTitle: string | undefined;
    let phaseId: string | undefined;
    let phaseTitle: string | undefined;

    if (parsed.projectSlug) {
      projectSlug = parsed.projectSlug;
      const project = await Project.findOne({ slug: projectSlug, isPublished: true }).select("title phases").lean();
      if (!project) {
        throw new HttpError(404, "Referenced project not found");
      }
      projectTitle = project.title;
      if (parsed.phaseId) {
        phaseId = parsed.phaseId;
        const phase = project.phases?.find((p) => p.id === phaseId);
        if (!phase) {
          throw new HttpError(404, "Referenced project phase not found");
        }
        phaseTitle = phase.title;
      }
    }

    const discussion = await discussionsRepository.create({
      authorId: userId,
      title,
      content,
      category,
      projectSlug,
      projectTitle,
      phaseId,
      phaseTitle,
    });

    return discussion;
  },

  async toggleUpvote(id: string, userId: string) {
    const result = await discussionsRepository.toggleUpvote(id, userId);
    if (!result) throw new HttpError(404, "Discussion not found");
    return result;
  },

  async deleteDiscussion(id: string, userId: string, isAdmin: boolean) {
    const deleted = await discussionsRepository.delete(id, userId, isAdmin);
    if (!deleted) throw new HttpError(404, "Discussion not found or permission denied");
    return { success: true };
  },

  // Comments
  async listComments(discussionId: string, currentUserId?: string) {
    const comments = await discussionsRepository.listComments(discussionId);

    return comments.map((c) => {
      const author = c.author as unknown as { _id: string; name: string; username?: string; avatar?: string };
      const hasUpvoted = currentUserId
        ? (c.upvotes || []).some((u) => u.toString() === currentUserId)
        : false;

      return {
        id: c._id.toString(),
        discussionId: c.discussionId.toString(),
        content: c.content,
        parentId: c.parentId ? c.parentId.toString() : null,
        upvoteCount: c.upvoteCount,
        isAcceptedSolution: c.isAcceptedSolution,
        hasUpvoted,
        author: {
          id: author?._id?.toString() || "",
          name: author?.name || "Anonymous",
          username: author?.username || "builder",
          avatar: author?.avatar,
        },
        createdAt: c.createdAt,
        updatedAt: c.updatedAt,
      };
    });
  },

  async createComment(
    userId: string,
    discussionId: string,
    data: { content: unknown; parentId?: unknown }
  ) {
    const parsed = parseWithZod(createCommentSchema, data);
    const content = parsed.content;
    const parentId = parsed.parentId || undefined;

    const created = await discussionsRepository.createComment({
      discussionId,
      authorId: userId,
      content,
      parentId,
    });
    if (!created) throw new HttpError(404, "Discussion not found");
    if ("invalidParent" in created) {
      throw new HttpError(400, "Parent comment not found in this discussion");
    }
    const comment = created.comment;

    const [discussion, replier, parentComment] = await Promise.all([
      Discussion.findById(discussionId).select("title author").lean(),
      User.findById(userId).select("name").lean(),
      parentId ? DiscussionComment.findById(parentId).select("author").lean() : Promise.resolve(null),
    ]);

    if (discussion) {
      const replierName = replier?.name || "A fellow builder";
      const notifiedIds = new Set<string>();
      const targets: string[] = [];

      const discAuthorId = discussion.author.toString();
      if (discAuthorId !== userId) {
        notifiedIds.add(discAuthorId);
        targets.push(discAuthorId);
      }
      const parentAuthorId = parentComment?.author?.toString();
      if (parentAuthorId && parentAuthorId !== userId && !notifiedIds.has(parentAuthorId)) {
        notifiedIds.add(parentAuthorId);
        targets.push(parentAuthorId);
      }

      if (targets.length > 0) {
        const recipients = await User.find({ _id: { $in: targets } })
          .select("email name emailNotifications")
          .lean();
        const commentIdStr = comment._id.toString();

        await Promise.all(
          recipients.flatMap((recipient) => {
            const rid = recipient._id.toString();
            const jobs = [
              jobQueueService.enqueue(
                "create_notification",
                {
                  userId: rid,
                  type: "discussion_reply",
                  title: `${replierName} replied in "${discussion.title.slice(0, 60)}"`,
                  message: content.slice(0, 200),
                  link: `/discussions/${discussionId}`,
                },
                { idempotencyKey: `reply-notif:${commentIdStr}:${rid}` }
              ),
            ];
            if (recipient.emailNotifications !== false) {
              jobs.push(
                jobQueueService.enqueue(
                  "send_reply_email",
                  {
                    to: recipient.email,
                    recipientName: recipient.name,
                    replierName,
                    discussionTitle: discussion.title,
                    discussionId,
                    replySnippet: content,
                  },
                  { idempotencyKey: `reply-email:${commentIdStr}:${rid}` }
                )
              );
            }
            return jobs;
          })
        );
      }
    }

    return comment;
  },

  async toggleCommentUpvote(commentId: string, userId: string) {
    const result = await discussionsRepository.toggleCommentUpvote(commentId, userId);
    if (!result) throw new HttpError(404, "Comment not found");
    return result;
  },

  async acceptSolution(discussionId: string, commentId: string, userId: string, isAdmin: boolean) {
    const result = await discussionsRepository.setAcceptedSolution(discussionId, commentId, userId, isAdmin);
    if (!result) throw new HttpError(404, "Discussion or comment not found");
    if ("forbidden" in result && result.forbidden) {
      throw new HttpError(403, "Only the author of this discussion can mark an accepted solution");
    }

    if (result.isResolved) {
      const [discussion, comment] = await Promise.all([
        Discussion.findById(discussionId).select("title").lean(),
        DiscussionComment.findById(commentId).select("author").lean(),
      ]);
      if (discussion && comment) {
        const commentAuthorId = comment.author.toString();
        if (commentAuthorId !== userId) {
          const recipient = await User.findById(commentAuthorId)
            .select("email name emailNotifications")
            .lean();
          if (recipient) {
            await jobQueueService.enqueue(
              "create_notification",
              {
                userId: recipient._id.toString(),
                type: "solution_accepted",
                title: "Your reply was marked as the accepted solution",
                message: `Discussion: ${discussion.title}`,
                link: `/discussions/${discussionId}`,
              },
              { idempotencyKey: `solution-notif:${discussionId}:${commentId}` }
            );
            if (recipient.emailNotifications !== false) {
              await jobQueueService.enqueue(
                "send_solution_email",
                {
                  to: recipient.email,
                  recipientName: recipient.name,
                  discussionTitle: discussion.title,
                  discussionId,
                },
                { idempotencyKey: `solution-email:${discussionId}:${commentId}` }
              );
            }
          }
        }
      }
    }

    return result;
  },

  async deleteComment(commentId: string, userId: string, isAdmin: boolean) {
    const result = await discussionsRepository.deleteComment(commentId, userId, isAdmin);
    if (!result) throw new HttpError(404, "Comment not found");
    if ("forbidden" in result && result.forbidden) {
      throw new HttpError(403, "You can only delete your own comments");
    }
    return { success: true };
  },
};

