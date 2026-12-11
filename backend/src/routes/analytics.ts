import { Router } from "express";
import rateLimit from "express-rate-limit";
import { recordProductEvent } from "../controllers/analytics.controller";

const router = Router();
const eventLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 90, standardHeaders: true, legacyHeaders: false });

router.post("/events", eventLimiter, recordProductEvent);

export default router;
