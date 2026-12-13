import { Router } from "express";
import {
  getDiscussions,
  getDiscussionById,
  createDiscussion,
  toggleUpvoteDiscussion,
  deleteDiscussion,
  getDiscussionComments,
  createComment,
  toggleUpvoteComment,
  acceptCommentSolution,
  deleteComment,
} from "../controllers/discussions.controller";
import { authenticate, optionalAuthenticate } from "../middleware/authenticate";
import { contentWriteLimiter, interactionWriteLimiter } from "../middleware/rateLimiter";

const router = Router();

// Discussions
router.get("/", optionalAuthenticate, getDiscussions);
router.post("/", authenticate, contentWriteLimiter, createDiscussion);
router.get("/:id", optionalAuthenticate, getDiscussionById);
router.delete("/:id", authenticate, contentWriteLimiter, deleteDiscussion);
router.post("/:id/upvote", authenticate, interactionWriteLimiter, toggleUpvoteDiscussion);

// Comments
router.get("/:id/comments", optionalAuthenticate, getDiscussionComments);
router.post("/:id/comments", authenticate, contentWriteLimiter, createComment);
router.post("/:id/comments/:commentId/upvote", authenticate, interactionWriteLimiter, toggleUpvoteComment);
router.post("/:id/comments/:commentId/accept", authenticate, interactionWriteLimiter, acceptCommentSolution);
router.delete("/:id/comments/:commentId", authenticate, contentWriteLimiter, deleteComment);

export default router;
