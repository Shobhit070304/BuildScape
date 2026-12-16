import { Router } from "express";
import { authenticate } from "../middleware/authenticate";
import { interactionWriteLimiter } from "../middleware/rateLimiter";
import { chat, clearHistory, getHistory } from "../controllers/assistant.controller";

const router = Router();
router.use(authenticate);

router.post("/chat", chat);
router.get("/history/:projectSlug/:phaseId", interactionWriteLimiter, getHistory);
router.delete("/history/:projectSlug/:phaseId", interactionWriteLimiter, clearHistory);

export default router;
