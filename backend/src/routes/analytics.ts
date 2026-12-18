import { Router } from "express";
import { recordProductEvent } from "../controllers/analytics.controller";
import { optionalAuthenticate } from "../middleware/authenticate";
import { publicReadLimiter } from "../middleware/rateLimiter";

const router = Router();

router.post("/events", optionalAuthenticate, publicReadLimiter, recordProductEvent);

export default router;
