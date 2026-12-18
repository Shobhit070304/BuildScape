import { getRedisClient } from "../config/redis";
import { metricsService } from "./metrics.service";

const DEFAULT_CACHE_TTL_SECONDS = 300;
const L1_MAX_TTL_SECONDS = 20;
const L1_MAX_ENTRIES = 500;

const PROJECT_LIST_KEY = "buildscape:v1:projects:list";
const PROJECT_COUNTS_KEY = "buildscape:v1:projects:counts";
const REVIEWS_GLOBAL_KEY = "buildscape:v2:reviews:global";
const STATS_PUBLIC_KEY = "buildscape:v2:stats:public";
const projectDetailKey = (slug: string) => `buildscape:v1:projects:slug:${slug}`;
const projectMetaKey = (slug: string) => `buildscape:v1:projects:meta:${slug}`;
const phaseContentKey = (slug: string, phaseId: string) =>
  `buildscape:v1:projects:phase:${slug}:${phaseId}`;

interface L1Entry {
  value: unknown;
  expiresAt: number;
}

// Short-lived in-process L1 cache to avoid repeated Upstash REST RTTs on hot reads.
const l1Cache = new Map<string, L1Entry>();
// Singleflight map prevents concurrent misses from dogpiling MongoDB.
const inFlightLoads = new Map<string, Promise<unknown>>();

function getL1<T>(key: string): T | undefined {
  const entry = l1Cache.get(key);
  if (!entry) return undefined;
  if (Date.now() >= entry.expiresAt) {
    l1Cache.delete(key);
    return undefined;
  }
  return entry.value as T;
}

function setL1<T>(key: string, value: T, ttlSeconds: number): void {
  const l1TtlMs = Math.min(ttlSeconds, L1_MAX_TTL_SECONDS) * 1000;
  if (l1TtlMs <= 0) return;
  if (l1Cache.size >= L1_MAX_ENTRIES) {
    const oldestKey = l1Cache.keys().next().value;
    if (oldestKey !== undefined) l1Cache.delete(oldestKey);
  }
  l1Cache.set(key, { value, expiresAt: Date.now() + l1TtlMs });
}

function deleteL1(...keys: string[]): void {
  for (const key of keys) {
    l1Cache.delete(key);
  }
}

// Upstash is the primary shared cache store; L1 absorbs bursts per instance and Redis outages fall back to MongoDB.
export async function cacheAside<T>(
  key: string,
  load: () => Promise<T>,
  ttlSeconds = DEFAULT_CACHE_TTL_SECONDS
): Promise<T> {
  const l1Hit = getL1<T>(key);
  if (l1Hit !== undefined) {
    metricsService.recordCacheHit("l1");
    return l1Hit;
  }

  const redis = getRedisClient();
  const existingLoad = inFlightLoads.get(key) as Promise<T> | undefined;
  if (existingLoad) return existingLoad;

  const pendingLoad = (async (): Promise<T> => {
    if (redis) {
      try {
        const cached = await redis.get<T>(key);
        if (cached !== null && cached !== undefined) {
          metricsService.recordCacheHit("l2");
          setL1(key, cached, ttlSeconds);
          return cached;
        }
      } catch (error) {
        console.warn("Upstash cache read failed; loading from MongoDB:", error);
      }
    }

    metricsService.recordCacheMiss();
    const value = await load();
    setL1(key, value, ttlSeconds);
    if (redis) {
      try {
        await redis.set(key, value, { ex: ttlSeconds });
      } catch (error) {
        console.warn("Upstash cache write failed:", error);
      }
    }
    return value;
  })();

  inFlightLoads.set(key, pendingLoad);
  try {
    return await pendingLoad;
  } finally {
    inFlightLoads.delete(key);
  }
}

export async function invalidateProjectCache(...slugs: string[]): Promise<void> {
  const cleanSlugs = [...new Set(slugs.filter(Boolean))];
  const keys = [
    PROJECT_LIST_KEY,
    PROJECT_COUNTS_KEY,
    ...cleanSlugs.map(projectDetailKey),
    ...cleanSlugs.map(projectMetaKey),
  ];
  deleteL1(...keys);
  for (const cachedKey of Array.from(l1Cache.keys())) {
    if (cleanSlugs.some((slug) => cachedKey.startsWith(`buildscape:v1:projects:phase:${slug}:`))) {
      l1Cache.delete(cachedKey);
    }
  }

  const redis = getRedisClient();
  if (!redis) return;
  try {
    const phaseKeysToDelete: string[] = [];
    for (const slug of cleanSlugs) {
      let cursor = 0;
      do {
        const [nextCursor, matched] = await redis.scan(cursor, {
          match: `buildscape:v1:projects:phase:${slug}:*`,
          count: 100,
        });
        if (Array.isArray(matched)) phaseKeysToDelete.push(...matched);
        cursor = Number(nextCursor) || 0;
      } while (cursor !== 0);
    }
    await redis.del(...keys, ...phaseKeysToDelete);
  } catch (error) {
    console.warn("Upstash project cache invalidation failed:", error);
  }
}

export async function invalidateProjectCountsCache(): Promise<void> {
  deleteL1(PROJECT_COUNTS_KEY, PROJECT_LIST_KEY, STATS_PUBLIC_KEY);
  const redis = getRedisClient();
  if (!redis) return;
  try {
    await redis.del(PROJECT_COUNTS_KEY, PROJECT_LIST_KEY, STATS_PUBLIC_KEY);
  } catch (error) {
    console.warn("Upstash project counts cache invalidation failed:", error);
  }
}

export async function invalidateReviewsCache(): Promise<void> {
  deleteL1(REVIEWS_GLOBAL_KEY);
  const redis = getRedisClient();
  if (!redis) return;
  try {
    await redis.del(REVIEWS_GLOBAL_KEY);
  } catch (error) {
    console.warn("Upstash reviews cache invalidation failed:", error);
  }
}

export async function invalidateStatsCache(): Promise<void> {
  deleteL1(STATS_PUBLIC_KEY);
  const redis = getRedisClient();
  if (!redis) return;
  try {
    await redis.del(STATS_PUBLIC_KEY);
  } catch (error) {
    console.warn("Upstash stats cache invalidation failed:", error);
  }
}

export const projectCacheKeys = {
  list: PROJECT_LIST_KEY,
  counts: PROJECT_COUNTS_KEY,
  detail: projectDetailKey,
  meta: projectMetaKey,
  phaseContent: phaseContentKey,
};

export const cacheKeys = {
  projectList: PROJECT_LIST_KEY,
  projectCounts: PROJECT_COUNTS_KEY,
  projectDetail: projectDetailKey,
  projectMeta: projectMetaKey,
  phaseContent: phaseContentKey,
  reviewsGlobal: REVIEWS_GLOBAL_KEY,
  statsPublic: STATS_PUBLIC_KEY,
};
