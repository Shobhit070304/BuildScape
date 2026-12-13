import type { Request } from "express";
import rateLimit from "express-rate-limit";

function userOrIpKey(req: Request): string {
  if (req.user?.userId) return `user:${req.user.userId}`;
  return `ip:${req.ip || req.socket.remoteAddress || "unknown"}`;
}

/** Rate limiter for authentication / OAuth endpoints. */
export const authWriteLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 25,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many authentication attempts. Please try again later." },
});

/** Rate limiter for sensitive account actions (sessions, export, deletion, profile). */
export const sensitiveAccountLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 15,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: userOrIpKey,
  message: { error: "Too many account requests. Please wait a few minutes and try again." },
});

/** Rate limiter for user-generated content (discussions, comments, reviews, issue reports). */
export const contentWriteLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: userOrIpKey,
  message: { error: "Too many submissions. Please slow down and try again shortly." },
});

/** Rate limiter for frequent workspace & community interactions (toggles, upvotes, notes, saves). */
export const interactionWriteLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 150,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: userOrIpKey,
  message: { error: "Too many requests in a short time. Please pause briefly." },
});

/** Rate limiter for admin mutation endpoints. */
export const adminWriteLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: userOrIpKey,
  message: { error: "Too many administrative changes. Please retry shortly." },
});
