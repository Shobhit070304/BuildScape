const MAX_LATENCY_SAMPLES = 500;

class MetricsRegistry {
  private requestsTotal = 0;
  private status2xx = 0;
  private status4xx = 0;
  private status5xx = 0;
  private latenciesMs: number[] = [];
  private cacheHitsL1 = 0;
  private cacheHitsL2 = 0;
  private cacheMisses = 0;
  private aiRequestsTotal = 0;
  private aiFallbacksUsed = 0;
  private aiFailures = 0;

  recordRequest(statusCode: number, durationMs: number): void {
    this.requestsTotal += 1;
    if (statusCode >= 500) this.status5xx += 1;
    else if (statusCode >= 400) this.status4xx += 1;
    else this.status2xx += 1;

    if (this.latenciesMs.length >= MAX_LATENCY_SAMPLES) {
      this.latenciesMs.shift();
    }
    this.latenciesMs.push(durationMs);
  }

  recordCacheHit(tier: "l1" | "l2"): void {
    if (tier === "l1") this.cacheHitsL1 += 1;
    else this.cacheHitsL2 += 1;
  }

  recordCacheMiss(): void {
    this.cacheMisses += 1;
  }

  recordAiOutcome(outcome: "primary" | "fallback" | "failure"): void {
    this.aiRequestsTotal += 1;
    if (outcome === "fallback") this.aiFallbacksUsed += 1;
    if (outcome === "failure") this.aiFailures += 1;
  }

  getSnapshot() {
    const sorted = [...this.latenciesMs].sort((a, b) => a - b);
    const avgMs = sorted.length
      ? Math.round((sorted.reduce((sum, v) => sum + v, 0) / sorted.length) * 10) / 10
      : 0;
    const p95Index = sorted.length ? Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95)) : 0;
    const p95Ms = sorted.length ? sorted[p95Index] : 0;
    const totalCacheReads = this.cacheHitsL1 + this.cacheHitsL2 + this.cacheMisses;
    const cacheHitRate = totalCacheReads > 0
      ? Math.round(((this.cacheHitsL1 + this.cacheHitsL2) / totalCacheReads) * 1000) / 10
      : 0;

    return {
      uptimeSeconds: Math.round(process.uptime()),
      memoryMb: Math.round((process.memoryUsage().rss / (1024 * 1024)) * 10) / 10,
      http: {
        requestsTotal: this.requestsTotal,
        status2xx: this.status2xx,
        status4xx: this.status4xx,
        status5xx: this.status5xx,
        avgLatencyMs: avgMs,
        p95LatencyMs: p95Ms,
      },
      cache: {
        l1Hits: this.cacheHitsL1,
        l2Hits: this.cacheHitsL2,
        misses: this.cacheMisses,
        hitRatePercent: cacheHitRate,
      },
      ai: {
        requestsTotal: this.aiRequestsTotal,
        fallbacksUsed: this.aiFallbacksUsed,
        failures: this.aiFailures,
      },
    };
  }
}

export const metricsService = new MetricsRegistry();
