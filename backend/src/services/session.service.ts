import { randomUUID } from "node:crypto";
import type { Request } from "express";
import { Types } from "mongoose";
import { getRedisClient } from "../config/redis";
import { User } from "../models/User";
import { UserSession, type AuthProvider } from "../models/UserSession";

export const SESSION_TTL_SECONDS = 7 * 24 * 60 * 60;
const ACTIVE_CACHE_TTL_SECONDS = 300;
const ACTIVITY_TOUCH_INTERVAL_MS = 5 * 60 * 1000;

const activeKey = (sessionId: string) => `buildscape:v1:session:active:${sessionId}`;
const revokedKey = (sessionId: string) => `buildscape:v1:session:revoked:${sessionId}`;
const userValidAfterKey = (userId: string) => `buildscape:v1:user:valid-after:${userId}`;

// Bounded local throttle map so we only touch MongoDB lastActiveAt every 5 minutes per session.
const lastTouchMap = new Map<string, number>();

function touchSessionActivity(sessionId: string): void {
  const now = Date.now();
  const prev = lastTouchMap.get(sessionId);
  if (prev && now - prev < ACTIVITY_TOUCH_INTERVAL_MS) return;
  if (lastTouchMap.size > 2_000) {
    const oldest = lastTouchMap.keys().next().value;
    if (oldest) lastTouchMap.delete(oldest);
  }
  lastTouchMap.set(sessionId, now);
  void UserSession.updateOne({ sessionId, revokedAt: null }, { $set: { lastActiveAt: new Date(now) } }).catch(
    () => undefined
  );
}

export function extractRequestMeta(req: Request): { userAgent: string; ipAddress: string } {
  const userAgent = (req.get("user-agent") || "").trim().slice(0, 300);
  const rawIp = (req.ip || "").trim();
  const ipAddress = rawIp.replace(/^::ffff:/, "").slice(0, 100);
  return { userAgent, ipAddress };
}

export function parseDeviceLabel(userAgent: string): string {
  if (!userAgent) return "Unknown browser";
  const ua = userAgent.toLowerCase();

  let browser = "Browser";
  if (ua.includes("edg/")) browser = "Edge";
  else if (ua.includes("opr/") || ua.includes("opera")) browser = "Opera";
  else if (ua.includes("chrome/") && !ua.includes("edg/")) browser = "Chrome";
  else if (ua.includes("firefox/")) browser = "Firefox";
  else if (ua.includes("safari/") && !ua.includes("chrome/")) browser = "Safari";

  let os = "";
  if (ua.includes("windows")) os = "Windows";
  else if (ua.includes("iphone") || ua.includes("ipad")) os = "iOS";
  else if (ua.includes("mac os")) os = "macOS";
  else if (ua.includes("android")) os = "Android";
  else if (ua.includes("linux")) os = "Linux";

  return os ? `${browser} on ${os}` : browser;
}

export const sessionService = {
  async createSession(input: {
    userId: string;
    provider: AuthProvider;
    userAgent: string;
    ipAddress: string;
  }): Promise<string> {
    const sessionId = randomUUID();
    const now = new Date();
    const expiresAt = new Date(now.getTime() + SESSION_TTL_SECONDS * 1000);

    await UserSession.create({
      userId: new Types.ObjectId(input.userId),
      sessionId,
      provider: input.provider,
      userAgent: input.userAgent,
      ipAddress: input.ipAddress,
      lastActiveAt: now,
      expiresAt,
    });

    const redis = getRedisClient();
    if (redis) {
      await redis.set(activeKey(sessionId), input.userId, { ex: SESSION_TTL_SECONDS }).catch(() => undefined);
    }

    return sessionId;
  },

  async verifySession(sessionId: string | undefined, userId: string, issuedAtSec?: number): Promise<boolean> {
    if (!sessionId || !userId || !Types.ObjectId.isValid(userId)) {
      return false;
    }

    const issuedAtMs = (issuedAtSec ?? 0) * 1000;
    const redis = getRedisClient();

    if (redis) {
      try {
        const [isRevoked, validAfterRaw, cachedUserId] = await Promise.all([
          redis.get<string>(revokedKey(sessionId)),
          redis.get<string | number>(userValidAfterKey(userId)),
          redis.get<string>(activeKey(sessionId)),
        ]);

        if (isRevoked) return false;
        if (validAfterRaw !== null && validAfterRaw !== undefined) {
          const validAfterMs = Number(validAfterRaw);
          if (Number.isFinite(validAfterMs) && issuedAtMs < validAfterMs) {
            return false;
          }
        }
        if (cachedUserId === userId) {
          touchSessionActivity(sessionId);
          return true;
        }
      } catch {
        // Fall through to MongoDB verification if Redis is unreachable.
      }
    }

    const [session, user] = await Promise.all([
      UserSession.findOne({ sessionId, userId: new Types.ObjectId(userId) })
        .select("revokedAt expiresAt")
        .lean(),
      User.findById(userId).select("tokenValidAfter").lean(),
    ]);

    if (!session || !user) return false;
    if (session.revokedAt || session.expiresAt <= new Date()) return false;
    if (user.tokenValidAfter && issuedAtMs < user.tokenValidAfter.getTime()) {
      return false;
    }

    if (redis) {
      await redis.set(activeKey(sessionId), userId, { ex: ACTIVE_CACHE_TTL_SECONDS }).catch(() => undefined);
    }
    touchSessionActivity(sessionId);
    return true;
  },

  async revokeSession(sessionId: string, userId: string): Promise<boolean> {
    if (!sessionId || !Types.ObjectId.isValid(userId)) return false;

    const updated = await UserSession.findOneAndUpdate(
      { sessionId, userId: new Types.ObjectId(userId), revokedAt: null },
      { $set: { revokedAt: new Date() } },
      { returnDocument: "after" }
    ).lean();

    lastTouchMap.delete(sessionId);

    const redis = getRedisClient();
    if (redis) {
      await Promise.all([
        redis.del(activeKey(sessionId)),
        redis.set(revokedKey(sessionId), "1", { ex: SESSION_TTL_SECONDS }),
      ]).catch(() => undefined);
    }

    return Boolean(updated);
  },

  async revokeAllUserSessions(userId: string): Promise<void> {
    if (!Types.ObjectId.isValid(userId)) return;
    const now = new Date();
    // Floor to second precision so a fresh JWT issued within the same second isn't rejected due to iat rounding.
    const validAfterMs = Math.floor(now.getTime() / 1000) * 1000;
    const validAfterDate = new Date(validAfterMs);
    const uid = new Types.ObjectId(userId);

    const activeSessions = await UserSession.find({ userId: uid, revokedAt: null })
      .select("sessionId")
      .lean();

    await Promise.all([
      User.findByIdAndUpdate(uid, { $set: { tokenValidAfter: validAfterDate } }),
      UserSession.updateMany({ userId: uid, revokedAt: null }, { $set: { revokedAt: now } }),
    ]);

    for (const s of activeSessions) {
      lastTouchMap.delete(s.sessionId);
    }

    const redis = getRedisClient();
    if (redis) {
      const ops: Promise<unknown>[] = [
        redis.set(userValidAfterKey(userId), String(validAfterMs), { ex: SESSION_TTL_SECONDS }),
      ];
      for (const s of activeSessions) {
        ops.push(redis.del(activeKey(s.sessionId)));
        ops.push(redis.set(revokedKey(s.sessionId), "1", { ex: SESSION_TTL_SECONDS }));
      }
      await Promise.all(ops).catch(() => undefined);
    }
  },

  async listUserSessions(userId: string, currentSessionId?: string) {
    if (!Types.ObjectId.isValid(userId)) return [];
    const sessions = await UserSession.find({
      userId: new Types.ObjectId(userId),
      revokedAt: null,
      expiresAt: { $gt: new Date() },
    })
      .sort({ lastActiveAt: -1 })
      .limit(25)
      .lean();

    return sessions.map((s) => ({
      id: s.sessionId,
      provider: s.provider,
      deviceLabel: parseDeviceLabel(s.userAgent),
      ipAddress: s.ipAddress || "Unknown",
      lastActiveAt: s.lastActiveAt,
      createdAt: s.createdAt,
      isCurrent: Boolean(currentSessionId && s.sessionId === currentSessionId),
    }));
  },
};
