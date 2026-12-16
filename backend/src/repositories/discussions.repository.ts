import mongoose from "mongoose";
import { runWithOptionalTransaction } from "../config/db";
import { Discussion, type DiscussionCategory } from "../models/Discussion";
import { DiscussionComment } from "../models/DiscussionComment";

export interface ListDiscussionsOptions {
  category?: string;
  projectSlug?: string;
  phaseId?: string;
  authorId?: string;
  sort?: "trending" | "latest" | "top" | "unanswered";
  q?: string;
  page?: number;
  limit?: number;
}

export const discussionsRepository = {
  async list(options: ListDiscussionsOptions) {
    const filter: Record<string, unknown> = {};

    if (options.category && options.category !== "all") {
      filter.category = options.category as DiscussionCategory;
    }
    if (options.projectSlug) {
      filter.projectSlug = options.projectSlug;
    }
    if (options.phaseId) {
      filter.phaseId = options.phaseId;
    }
    if (options.authorId && mongoose.Types.ObjectId.isValid(options.authorId)) {
      filter.author = new mongoose.Types.ObjectId(options.authorId);
    }
    if (options.q && options.q.trim()) {
      const safeQuery = options.q.trim().slice(0, 80);
      const regex = new RegExp(safeQuery.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
      filter.$or = [{ title: regex }, { content: regex }];
    }

    const page = Math.max(1, options.page || 1);
    const limit = Math.min(50, Math.max(1, options.limit || 20));
    const skip = (page - 1) * limit;

    let sortQuery: Record<string, 1 | -1> = { createdAt: -1 };
    if (options.sort === "trending") {
      sortQuery = { upvoteCount: -1, replyCount: -1, createdAt: -1 };
    } else if (options.sort === "top") {
      sortQuery = { upvoteCount: -1, createdAt: -1 };
    } else if (options.sort === "unanswered") {
      filter.replyCount = 0;
      sortQuery = { createdAt: -1 };
    }

    const [discussions, total] = await Promise.all([
      Discussion.find(filter)
        .populate("author", "name username avatar")
        .sort(sortQuery)
        .skip(skip)
        .limit(limit)
        .lean(),
      Discussion.countDocuments(filter),
    ]);

    return {
      discussions,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  },

  async findById(id: string) {
    if (!mongoose.Types.ObjectId.isValid(id)) return null;
    return Discussion.findById(id)
      .populate("author", "name username avatar bio")
      .populate("acceptedCommentId")
      .lean();
  },

  async incrementViews(id: string) {
    if (!mongoose.Types.ObjectId.isValid(id)) return;
    await Discussion.findByIdAndUpdate(id, { $inc: { views: 1 } });
  },

  async create(data: {
    authorId: string;
    title: string;
    content: string;
    category: DiscussionCategory;
    projectSlug?: string;
    projectTitle?: string;
    phaseId?: string;
    phaseTitle?: string;
  }) {
    const discussion = new Discussion({
      author: new mongoose.Types.ObjectId(data.authorId),
      title: data.title,
      content: data.content,
      category: data.category,
      projectSlug: data.projectSlug,
      projectTitle: data.projectTitle,
      phaseId: data.phaseId,
      phaseTitle: data.phaseTitle,
    });
    return (await discussion.save()).populate("author", "name username avatar");
  },

  async delete(id: string, authorId: string, isAdmin = false) {
    if (!mongoose.Types.ObjectId.isValid(id)) return null;
    const filter = isAdmin ? { _id: id } : { _id: id, author: authorId };
    return runWithOptionalTransaction(async (session) => {
      const discussion = await Discussion.findOneAndDelete(filter, { session }).lean();
      if (discussion) {
        await DiscussionComment.deleteMany({ discussionId: discussion._id }, session ? { session } : {});
      }
      return discussion;
    });
  },

  async toggleUpvote(id: string, userId: string) {
    if (!mongoose.Types.ObjectId.isValid(id) || !mongoose.Types.ObjectId.isValid(userId)) {
      return null;
    }
    const userObjectId = new mongoose.Types.ObjectId(userId);
    const added = await Discussion.findOneAndUpdate(
      { _id: id, upvotes: { $ne: userObjectId } },
      { $addToSet: { upvotes: userObjectId }, $inc: { upvoteCount: 1 } },
      { returnDocument: "after" }
    )
      .select("upvoteCount")
      .lean();
    if (added) {
      return { hasUpvoted: true, upvoteCount: added.upvoteCount };
    }

    const removed = await Discussion.findOneAndUpdate(
      { _id: id, upvotes: userObjectId },
      { $pull: { upvotes: userObjectId }, $inc: { upvoteCount: -1 } },
      { returnDocument: "after" }
    )
      .select("upvoteCount")
      .lean();
    if (!removed) return null;

    return {
      hasUpvoted: false,
      upvoteCount: Math.max(0, removed.upvoteCount),
    };
  },

  // Comments operations
  async listComments(discussionId: string) {
    if (!mongoose.Types.ObjectId.isValid(discussionId)) return [];
    return DiscussionComment.find({ discussionId })
      .populate("author", "name username avatar")
      .sort({ createdAt: 1 })
      .limit(200)
      .lean();
  },

  async createComment(data: {
    discussionId: string;
    authorId: string;
    content: string;
    parentId?: string;
  }) {
    if (!mongoose.Types.ObjectId.isValid(data.discussionId)) return null;
    const discId = new mongoose.Types.ObjectId(data.discussionId);

    const parentObjId =
      data.parentId && mongoose.Types.ObjectId.isValid(data.parentId)
        ? new mongoose.Types.ObjectId(data.parentId)
        : undefined;

    if (parentObjId) {
      const parentComment = await DiscussionComment.findOne({
        _id: parentObjId,
        discussionId: discId,
      })
        .select("_id")
        .lean();
      if (!parentComment) return { invalidParent: true as const };
    }

    return runWithOptionalTransaction(async (session) => {
      const updatedDiscussion = await Discussion.findByIdAndUpdate(
        discId,
        { $inc: { replyCount: 1 } },
        { session }
      )
        .select("_id")
        .lean();
      if (!updatedDiscussion) return null;

      const comment = new DiscussionComment({
        discussionId: discId,
        author: new mongoose.Types.ObjectId(data.authorId),
        content: data.content,
        parentId: parentObjId,
      });
      const saved = await comment.save({ session });
      const populated = await saved.populate("author", "name username avatar");
      return { comment: populated.toObject() };
    });
  },

  async toggleCommentUpvote(commentId: string, userId: string) {
    if (!mongoose.Types.ObjectId.isValid(commentId) || !mongoose.Types.ObjectId.isValid(userId)) {
      return null;
    }
    const userObjectId = new mongoose.Types.ObjectId(userId);
    const added = await DiscussionComment.findOneAndUpdate(
      { _id: commentId, upvotes: { $ne: userObjectId } },
      { $addToSet: { upvotes: userObjectId }, $inc: { upvoteCount: 1 } },
      { returnDocument: "after" }
    )
      .select("upvoteCount")
      .lean();
    if (added) {
      return { hasUpvoted: true, upvoteCount: added.upvoteCount };
    }

    const removed = await DiscussionComment.findOneAndUpdate(
      { _id: commentId, upvotes: userObjectId },
      { $pull: { upvotes: userObjectId }, $inc: { upvoteCount: -1 } },
      { returnDocument: "after" }
    )
      .select("upvoteCount")
      .lean();
    if (!removed) return null;

    return {
      hasUpvoted: false,
      upvoteCount: Math.max(0, removed.upvoteCount),
    };
  },

  async setAcceptedSolution(discussionId: string, commentId: string, userId: string, isAdmin = false) {
    if (!mongoose.Types.ObjectId.isValid(discussionId) || !mongoose.Types.ObjectId.isValid(commentId)) {
      return null;
    }

    return runWithOptionalTransaction(async (session) => {
      const [discussion, comment] = await Promise.all([
        Discussion.findById(discussionId).session(session ?? null),
        DiscussionComment.findById(commentId).session(session ?? null),
      ]);
      if (!discussion) return null;
      if (!isAdmin && discussion.author.toString() !== userId) {
        return { forbidden: true };
      }
      if (!comment || !comment.discussionId.equals(discussion._id)) {
        return null;
      }

      if (comment.isAcceptedSolution) {
        comment.isAcceptedSolution = false;
        discussion.isResolved = false;
        discussion.acceptedCommentId = undefined;
      } else {
        await DiscussionComment.updateMany(
          { discussionId: discussion._id, isAcceptedSolution: true },
          { $set: { isAcceptedSolution: false } },
          session ? { session } : {}
        );
        comment.isAcceptedSolution = true;
        discussion.isResolved = true;
        discussion.acceptedCommentId = comment._id;
      }

      await Promise.all([comment.save({ session }), discussion.save({ session })]);

      return {
        isResolved: discussion.isResolved,
        acceptedCommentId: discussion.acceptedCommentId,
      };
    });
  },

  async deleteComment(commentId: string, userId: string, isAdmin = false) {
    if (!mongoose.Types.ObjectId.isValid(commentId)) return null;

    return runWithOptionalTransaction(async (session) => {
      const existing = await DiscussionComment.findById(commentId)
        .select("author discussionId isAcceptedSolution")
        .session(session ?? null)
        .lean();
      if (!existing) return null;

      if (!isAdmin && existing.author.toString() !== userId) {
        return { forbidden: true };
      }

      const deleted = await DiscussionComment.findOneAndDelete(
        isAdmin ? { _id: commentId } : { _id: commentId, author: existing.author },
        { session }
      ).lean();
      if (!deleted) return null;

      // Remove direct child replies so no orphaned thread nodes remain and count matches.
      const children = await DiscussionComment.find({
        discussionId: existing.discussionId,
        parentId: existing._id,
      })
        .select("_id isAcceptedSolution")
        .session(session ?? null)
        .lean();

      const sessionOpts = session ? { session } : {};
      if (children.length > 0) {
        await DiscussionComment.deleteMany({ _id: { $in: children.map((c) => c._id) } }, sessionOpts);
      }

      const deletedIds = [existing._id, ...children.map((c) => c._id)];
      const hadAccepted = existing.isAcceptedSolution || children.some((c) => c.isAcceptedSolution);
      const discUpdate: Record<string, unknown> = {
        $inc: { replyCount: -(1 + children.length) },
      };
      if (hadAccepted) {
        discUpdate.$set = { isResolved: false };
        discUpdate.$unset = { acceptedCommentId: 1 };
      }

      await Discussion.updateOne(
        hadAccepted
          ? { _id: existing.discussionId, acceptedCommentId: { $in: deletedIds } }
          : { _id: existing.discussionId },
        discUpdate,
        sessionOpts
      );
      if (hadAccepted) {
        await Discussion.updateOne(
          { _id: existing.discussionId, isResolved: true, acceptedCommentId: { $in: deletedIds } },
          { $set: { isResolved: false }, $unset: { acceptedCommentId: 1 } },
          sessionOpts
        );
      }

      return deleted;
    });
  },
};
