import { Router } from "express";
import { getPublicUserProfile, getUserActivity } from "../controllers/users.controller";
import { publicReadLimiter } from "../middleware/rateLimiter";

const router = Router();

// GET /api/users/:username/activity (contribution graph & streaks)
router.get("/:username/activity", publicReadLimiter, getUserActivity);

// GET /api/users/:username (public profile)
router.get("/:username", getPublicUserProfile);

export default router;

