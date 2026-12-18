import { Router } from "express";
import { env } from "../config/env";
import { asyncHandler } from "../middleware/asyncHandler";
import { optionalAuthenticate } from "../middleware/authenticate";
import { sensitiveAccountLimiter } from "../middleware/rateLimiter";
import { emailService } from "../services/email.service";
import { HttpError } from "../services/httpError";
import { parseWithZod } from "../lib/validation";
import { supportInquirySchema } from "../schemas";

const router = Router();

router.post(
  "/",
  optionalAuthenticate,
  sensitiveAccountLimiter,
  asyncHandler(async (req, res) => {
    const {
      name: cleanName,
      email: cleanEmail,
      subject: cleanSubject,
      message: cleanMessage,
    } = parseWithZod(supportInquirySchema, req.body ?? {});

    const deliveredViaEmail = await emailService.sendSupportInquiryEmail({
      fromName: cleanName,
      fromEmail: cleanEmail,
      subject: cleanSubject,
      message: cleanMessage,
      userId: req.user?.userId,
    });

    if (!deliveredViaEmail) {
      throw new HttpError(
        503,
        `Support email delivery is currently unavailable. Please email us directly at ${env.SUPPORT_EMAIL}.`
      );
    }

    res.status(201).json({
      success: true,
      message: `Your message has been sent. We'll reply to ${cleanEmail} as soon as possible.`,
    });
  })
);

export default router;
