import type { NextFunction, Request, Response } from "express";
import rateLimit from "express-rate-limit";
import { Ratelimit } from "@upstash/ratelimit";
import { getRedisClient } from "../config/redis";

function userOrIpKey(req: Request): string {
  if (req.user?.userId) return `user:${req.user.userId}`;
  return `ip:${req.ip || req.socket.remoteAddress || "unknown"}`;
}

function ipKey(req: Request): string {
  return `ip:${req.ip || req.socket.remoteAddress || "unknown"}`;
}

function createDistributedLimiter(options: {
  prefix: string;
  max: number;
  windowMinutes: number;
  message: string;
  keyGenerator?: (req: Request) => string;
}) {
  const windowMs = options.windowMinutes * 60 * 1000;
  const resolveKey = options.keyGenerator ?? userOrIpKey;

  const memoryFallback = rateLimit({
    windowMs,
    max: options.max,
    standardHeaders: true,
    legacyHeaders: false,
    keyGenerator: resolveKey,
    message: { success: false, message: options.message },
  });

  let upstashLimiter: Ratelimit | null = null;
  let upstashClientRef: ReturnType<typeof getRedisClient> = null;

  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    const redis = getRedisClient();
    if (!redis) {
      memoryFallback(req, res, next);
      return;
    }

    try {
      if (!upstashLimiter || upstashClientRef !== redis) {
        upstashClientRef = redis;
        upstashLimiter = new Ratelimit({
          redis,
          limiter: Ratelimit.slidingWindow(options.max, `${options.windowMinutes} m`),
          prefix: `buildscape:rl:${options.prefix}`,
          analytics: false,
        });
      }

      const result = await upstashLimiter.limit(resolveKey(req));
      res.setHeader("RateLimit-Limit", String(result.limit));
      res.setHeader("RateLimit-Remaining", String(Math.max(0, result.remaining)));
      res.setHeader("RateLimit-Reset", String(Math.ceil(result.reset / 1000)));

      if (!result.success) {
        const retryAfter = Math.max(1, Math.ceil((result.reset - Date.now()) / 1000));
        res.setHeader("Retry-After", String(retryAfter));
        res.status(429).json({ success: false, message: options.message });
        return;
      }

      next();
    } catch {
      memoryFallback(req, res, next);
    }
  };
}

/** Rate limiter for authentication / OAuth endpoints. */
export const authWriteLimiter = createDistributedLimiter({
  prefix: "auth",
  windowMinutes: 15,
  max: 25,
  keyGenerator: ipKey,
  message: "Too many authentication attempts. Please try again later.",
});

/** Rate limiter for sensitive account actions (sessions, export, deletion, profile). */
export const sensitiveAccountLimiter = createDistributedLimiter({
  prefix: "account",
  windowMinutes: 15,
  max: 15,
  message: "Too many account requests. Please wait a few minutes and try again.",
});

/** Rate limiter for user-generated content (discussions, comments, reviews, issue reports). */
export const contentWriteLimiter = createDistributedLimiter({
  prefix: "content",
  windowMinutes: 15,
  max: 30,
  message: "Too many submissions. Please slow down and try again shortly.",
});

/** Rate limiter for frequent workspace & community interactions (toggles, upvotes, notes, saves). */
export const interactionWriteLimiter = createDistributedLimiter({
  prefix: "interaction",
  windowMinutes: 15,
  max: 150,
  message: "Too many requests in a short time. Please pause briefly.",
});

/** Rate limiter for admin mutation endpoints. */
export const adminWriteLimiter = createDistributedLimiter({
  prefix: "admin",
  windowMinutes: 15,
  max: 60,
  message: "Too many administrative changes. Please retry shortly.",
});

/** Rate limiter for heavier public read / telemetry endpoints. */
export const publicReadLimiter = createDistributedLimiter({
  prefix: "public-read",
  windowMinutes: 15,
  max: 120,
  keyGenerator: ipKey,
  message: "Too many requests. Please slow down briefly.",
});
