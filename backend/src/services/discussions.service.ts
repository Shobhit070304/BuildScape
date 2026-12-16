import { discussionsRepository, type ListDiscussionsOptions } from "../repositories/discussions.repository";
import { Discussion } from "../models/Discussion";
import { DiscussionComment } from "../models/DiscussionComment";
import { Project } from "../models/Project";
import { User } from "../models/User";
import { emailService } from "./email.service";
import { HttpError } from "./httpError";
import { notificationService } from "./notification.service";
import type { DiscussionCategory } from "../models/Discussion";

const ALLOWED_CATEGORIES: DiscussionCategory[] = ["general", "question", "showcase", "architecture", "tip"];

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
    if (typeof data.title !== "string" || !data.title.trim()) {
      throw new HttpError(400, "Discussion title is required");
    }
    const title = data.title.trim();
    if (title.length < 5 || title.length > 200) {
      throw new HttpError(400, "Title must be between 5 and 200 characters");
    }

    if (typeof data.content !== "string" || !data.content.trim()) {
      throw new HttpError(400, "Discussion content is required");
    }
    const content = data.content.trim();
    if (content.length < 10 || content.length > 20_000) {
      throw new HttpError(400, "Content must be between 10 and 20,000 characters");
    }

    const category = (typeof data.category === "string" && ALLOWED_CATEGORIES.includes(data.category as DiscussionCategory))
      ? (data.category as DiscussionCategory)
      : "general";

    let projectSlug: string | undefined;
    let projectTitle: string | undefined;
    let phaseId: string | undefined;
    let phaseTitle: string | undefined;

    if (typeof data.projectSlug === "string" && data.projectSlug.trim()) {
      projectSlug = data.projectSlug.trim();
      const project = await Project.findOne({ slug: projectSlug }).select("title phases").lean();
      if (!project) {
        throw new HttpError(404, "Referenced project not found");
      }
      projectTitle = project.title;
      if (typeof data.phaseId === "string" && data.phaseId.trim()) {
        phaseId = data.phaseId.trim();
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
    if (typeof data.content !== "string" || !data.content.trim()) {
      throw new HttpError(400, "Comment content cannot be blank");
    }
    const content = data.content.trim();
    if (content.length < 2 || content.length > 10_000) {
      throw new HttpError(400, "Comment must be between 2 and 10,000 characters");
    }

    const parentId = typeof data.parentId === "string" && data.parentId.trim()
      ? data.parentId.trim()
      : undefined;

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

    // Notify discussion author (and parent comment author if nested) in the background.
    void (async () => {
      try {
        const [discussion, replier, parentComment] = await Promise.all([
          Discussion.findById(discussionId).select("title author").lean(),
          User.findById(userId).select("name").lean(),
          parentId ? DiscussionComment.findById(parentId).select("author").lean() : Promise.resolve(null),
        ]);
        if (!discussion) return;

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
        if (targets.length === 0) return;

        const recipients = await User.find({ _id: { $in: targets } })
          .select("email name emailNotifications")
          .lean();

        await Promise.all(
          recipients.map(async (recipient) => {
            await notificationService.create({
              userId: recipient._id,
              type: "discussion_reply",
              title: `${replierName} replied in "${discussion.title.slice(0, 60)}"`,
              message: content.slice(0, 200),
              link: `/discussions/${discussionId}`,
            });
            if (recipient.emailNotifications !== false) {
              await emailService.sendDiscussionReplyEmail({
                to: recipient.email,
                recipientName: recipient.name,
                replierName,
                discussionTitle: discussion.title,
                discussionId,
                replySnippet: content,
              });
            }
          })
        );
      } catch (err) {
        console.warn("Discussion reply notification failed:", err);
      }
    })();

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
      void (async () => {
        try {
          const [discussion, comment] = await Promise.all([
            Discussion.findById(discussionId).select("title").lean(),
            DiscussionComment.findById(commentId).select("author").lean(),
          ]);
          if (!discussion || !comment) return;
          const commentAuthorId = comment.author.toString();
          if (commentAuthorId === userId) return;

          const recipient = await User.findById(commentAuthorId)
            .select("email name emailNotifications")
            .lean();
          if (!recipient) return;

          await notificationService.create({
            userId: recipient._id,
            type: "solution_accepted",
            title: "Your reply was marked as the accepted solution",
            message: `Discussion: ${discussion.title}`,
            link: `/discussions/${discussionId}`,
          });

          if (recipient.emailNotifications !== false) {
            await emailService.sendAcceptedSolutionEmail({
              to: recipient.email,
              recipientName: recipient.name,
              discussionTitle: discussion.title,
              discussionId,
            });
          }
        } catch (err) {
          console.warn("Accepted solution notification failed:", err);
        }
      })();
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

