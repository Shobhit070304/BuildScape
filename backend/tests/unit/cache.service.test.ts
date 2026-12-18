import { describe, expect, it, vi } from "vitest";
import { cacheAside, invalidateProjectCache, projectCacheKeys } from "../../src/services/cache.service";

describe("cacheAside & singleflight", () => {
  it("serves subsequent reads from L1 cache without calling loader again", async () => {
    await invalidateProjectCache("cache-unit-slug");
    const loader = vi.fn(async () => ({ items: [1, 2, 3] }));

    const first = await cacheAside(projectCacheKeys.detail("cache-unit-slug"), loader, 60);
    const second = await cacheAside(projectCacheKeys.detail("cache-unit-slug"), loader, 60);

    expect(first).toEqual({ items: [1, 2, 3] });
    expect(second).toEqual({ items: [1, 2, 3] });
    expect(loader).toHaveBeenCalledTimes(1);
  });

  it("deduplicates concurrent cache misses with singleflight", async () => {
    await invalidateProjectCache("singleflight-slug");
    let resolveLoad!: (val: string) => void;
    const loader = vi.fn(
      () =>
        new Promise<string>((resolve) => {
          resolveLoad = resolve;
        })
    );

    const p1 = cacheAside(projectCacheKeys.detail("singleflight-slug"), loader, 60);
    const p2 = cacheAside(projectCacheKeys.detail("singleflight-slug"), loader, 60);
    const p3 = cacheAside(projectCacheKeys.detail("singleflight-slug"), loader, 60);

    resolveLoad("loaded-once");
    const results = await Promise.all([p1, p2, p3]);

    expect(results).toEqual(["loaded-once", "loaded-once", "loaded-once"]);
    expect(loader).toHaveBeenCalledTimes(1);
  });

  it("invalidates L1 entries cleanly", async () => {
    const key = projectCacheKeys.detail("invalidate-slug");
    await invalidateProjectCache("invalidate-slug");

    const loader = vi.fn(async () => "v1");
    expect(await cacheAside(key, loader, 60)).toBe("v1");

    await invalidateProjectCache("invalidate-slug");
    const loaderV2 = vi.fn(async () => "v2");
    expect(await cacheAside(key, loaderV2, 60)).toBe("v2");
  });
});
