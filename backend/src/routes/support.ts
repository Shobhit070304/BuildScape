import { Router } from "express";
import { env } from "../config/env";
import { asyncHandler } from "../middleware/asyncHandler";
import { optionalAuthenticate } from "../middleware/authenticate";
import { sensitiveAccountLimiter } from "../middleware/rateLimiter";
import { emailService } from "../services/email.service";
import { HttpError } from "../services/httpError";

const router = Router();

router.post(
  "/",
  optionalAuthenticate,
  sensitiveAccountLimiter,
  asyncHandler(async (req, res) => {
    const { name, email, subject, message } = req.body ?? {};
    const cleanName = typeof name === "string" ? name.trim() : "";
    const cleanEmail = typeof email === "string" ? email.trim().toLowerCase() : "";
    const cleanSubject = typeof subject === "string" ? subject.trim() : "";
    const cleanMessage = typeof message === "string" ? message.trim() : "";

    if (cleanName.length < 2 || cleanName.length > 80) {
      throw new HttpError(400, "Please enter your name (2–80 characters).");
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail) || cleanEmail.length > 160) {
      throw new HttpError(400, "Please enter a valid email address.");
    }
    if (cleanSubject.length < 3 || cleanSubject.length > 140) {
      throw new HttpError(400, "Please enter a short subject (3–140 characters).");
    }
    if (cleanMessage.length < 10 || cleanMessage.length > 3000) {
      throw new HttpError(400, "Please enter your message (10–3,000 characters).");
    }

    const deliveredViaEmail = await emailService.sendSupportInquiryEmail({
      fromName: cleanName,
      fromEmail: cleanEmail,
      subject: cleanSubject,
      message: cleanMessage,
      userId: req.user?.userId,
    });

    if (!deliveredViaEmail) {
      res.status(503).json({
        error: `Support email delivery is currently unavailable. Please email us directly at ${env.SUPPORT_EMAIL}.`,
      });
      return;
    }

    res.status(201).json({
      success: true,
      message: `Your message has been sent. We'll reply to ${cleanEmail} as soon as possible.`,
    });
  })
);

export default router;
