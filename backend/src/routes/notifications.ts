import { Router } from "express";
import { asyncHandler } from "../middleware/asyncHandler";
import { authenticate } from "../middleware/authenticate";
import { interactionWriteLimiter } from "../middleware/rateLimiter";
import { notificationService } from "../services/notification.service";

const router = Router();
router.use(authenticate);

router.get(
  "/",
  asyncHandler(async (req, res) => {
    const result = await notificationService.listForUser(req.user!.userId);
    res.json(result);
  })
);

router.post(
  "/read-all",
  interactionWriteLimiter,
  asyncHandler(async (req, res) => {
    const result = await notificationService.markAllRead(req.user!.userId);
    res.json(result);
  })
);

router.patch(
  "/:id/read",
  interactionWriteLimiter,
  asyncHandler(async (req, res) => {
    const result = await notificationService.markRead(req.user!.userId, String(req.params.id));
    res.json(result);
  })
);

export default router;
