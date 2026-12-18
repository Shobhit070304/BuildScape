import { createHash } from "node:crypto";
import { asyncHandler } from "../middleware/asyncHandler";
import { getRedisClient } from "../config/redis";
import { parseWithZod } from "../lib/validation";
import { ProductEvent } from "../models/ProductEvent";
import { analyticsEventSchema } from "../schemas";

const DEDUPE_TTL_SECONDS = 60;
const MAX_LOCAL_DEDUPE_ENTRIES = 5_000;
const localDedupeCache = new Map<string, number>();

async function shouldRecordEvent(actorKey: string, name: string, projectSlug?: string): Promise<boolean> {
  const dedupeKey = `buildscape:v1:analytics:dedupe:${actorKey}:${name}:${projectSlug || "none"}`;
  const redis = getRedisClient();

  if (redis) {
    try {
      const acquired = await redis.set(dedupeKey, "1", { ex: DEDUPE_TTL_SECONDS, nx: true });
      return acquired === "OK";
    } catch {
      // Fall through to local dedupe cache if Redis fails.
    }
  }

  const now = Date.now();
  const expiresAt = localDedupeCache.get(dedupeKey);
  if (expiresAt && expiresAt > now) {
    return false;
  }
  if (localDedupeCache.size >= MAX_LOCAL_DEDUPE_ENTRIES) {
    const oldest = localDedupeCache.keys().next().value;
    if (oldest) localDedupeCache.delete(oldest);
  }
  localDedupeCache.set(dedupeKey, now + DEDUPE_TTL_SECONDS * 1000);
  return true;
}

export const recordProductEvent = asyncHandler(async (req, res) => {
  const { name, projectSlug } = parseWithZod(analyticsEventSchema, req.body ?? {});

  const actorSource = req.user?.userId
    ? `u:${req.user.userId}`
    : `a:${createHash("sha256")
        .update(`${req.ip || "unknown"}|${req.get("user-agent") || ""}`)
        .digest("hex")
        .slice(0, 16)}`;

  const fresh = await shouldRecordEvent(actorSource, name, projectSlug);
  if (!fresh) {
    res.status(202).json({ accepted: true, deduplicated: true });
    return;
  }

  await ProductEvent.create({ name, projectSlug });
  res.status(202).json({ accepted: true });
});

export const getProductAnalytics = asyncHandler(async (_req, res) => {
  const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
  const events = await ProductEvent.aggregate([
    { $match: { createdAt: { $gte: since } } },
    { $group: { _id: { name: "$name", projectSlug: { $ifNull: ["$projectSlug", ""] } }, count: { $sum: 1 } } },
    { $sort: { "_id.name": 1, count: -1 } },
  ]);
  res.json({
    windowDays: 30,
    events: events.map(({ _id, count }) => ({
      name: _id.name,
      projectSlug: _id.projectSlug || undefined,
      count,
    })),
  });
});
