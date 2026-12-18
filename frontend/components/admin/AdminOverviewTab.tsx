"use client";

import Link from "next/link";
import { Activity, Flag, MessageSquare, Plus, RefreshCw } from "lucide-react";
import type { AdminMetricsResponse } from "@/lib/api";

interface AdminOverviewTabProps {
  metricsData: AdminMetricsResponse | null;
  retryingJobId: string | null;
  onRefreshMetrics: () => Promise<void>;
  onRetryJob: (jobId: string) => Promise<void>;
  onCreateProject: () => void;
  onOpenDiscussions: () => void;
}

export function AdminOverviewTab({
  metricsData,
  retryingJobId,
  onRefreshMetrics,
  onRetryJob,
  onCreateProject,
  onOpenDiscussions,
}: AdminOverviewTabProps) {
  return (
    <div className="mt-6 space-y-6">
      <div className="rounded-2xl border border-white/[0.08] bg-[#0A0A0E] p-6">
        <h2 className="text-base font-semibold text-white mb-2">Quick Navigation Shortcuts</h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mt-4">
          <button
            type="button"
            onClick={onCreateProject}
            className="rounded-xl border border-white/10 bg-white/[0.02] p-4 text-left hover:border-white/20 hover:bg-white/[0.05] transition-all cursor-pointer"
          >
            <Plus className="h-5 w-5 text-indigo-400 mb-2" />
            <h3 className="text-xs font-semibold text-white">Create New Project</h3>
            <p className="text-[11px] text-neutral-400 mt-1">
              Author a new project curriculum with structured phases.
            </p>
          </button>

          <button
            type="button"
            onClick={onOpenDiscussions}
            className="rounded-xl border border-white/10 bg-white/[0.02] p-4 text-left hover:border-white/20 hover:bg-white/[0.05] transition-all cursor-pointer"
          >
            <MessageSquare className="h-5 w-5 text-purple-400 mb-2" />
            <h3 className="text-xs font-semibold text-white">Moderate Community</h3>
            <p className="text-[11px] text-neutral-400 mt-1">
              Review live threads, solve issues, and remove spam.
            </p>
          </button>

          <Link
            href="/admin/issues"
            className="rounded-xl border border-white/10 bg-white/[0.02] p-4 text-left hover:border-white/20 hover:bg-white/[0.05] transition-all"
          >
            <Flag className="h-5 w-5 text-amber-400 mb-2" />
            <h3 className="text-xs font-semibold text-white">Inspect Curriculum Issues</h3>
            <p className="text-[11px] text-neutral-400 mt-1">
              Review feedback on broken links or unclear code.
            </p>
          </Link>
        </div>
      </div>

      {/* Backend Runtime Metrics & Outbox Queue */}
      <div className="rounded-2xl border border-white/[0.08] bg-[#0A0A0E] p-6">
        <div className="flex items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-2">
            <Activity className="h-4 w-4 text-emerald-400" />
            <h2 className="text-base font-semibold text-white">API Health & Background Queue</h2>
          </div>
          <button
            type="button"
            onClick={() => void onRefreshMetrics()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.03] px-2.5 py-1 text-[11px] text-neutral-300 hover:bg-white/[0.08] cursor-pointer"
          >
            <RefreshCw className="h-3 w-3" />
            <span>Refresh</span>
          </button>
        </div>

        {metricsData ? (
          <div className="space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="rounded-xl border border-white/[0.06] bg-[#07070A] p-3">
                <span className="text-[10px] font-mono uppercase text-neutral-400 block">Avg / P95 Latency</span>
                <span className="mt-1 font-mono text-sm font-semibold text-white block">
                  {metricsData.metrics.http.avgLatencyMs}ms / {metricsData.metrics.http.p95LatencyMs}ms
                </span>
              </div>
              <div className="rounded-xl border border-white/[0.06] bg-[#07070A] p-3">
                <span className="text-[10px] font-mono uppercase text-neutral-400 block">Cache Hit Rate</span>
                <span className="mt-1 font-mono text-sm font-semibold text-emerald-400 block">
                  {metricsData.metrics.cache.hitRatePercent}%
                </span>
              </div>
              <div className="rounded-xl border border-white/[0.06] bg-[#07070A] p-3">
                <span className="text-[10px] font-mono uppercase text-neutral-400 block">Outbox Pending / Done</span>
                <span className="mt-1 font-mono text-sm font-semibold text-white block">
                  {metricsData.queue.pending} / {metricsData.queue.completed}
                </span>
              </div>
              <div className="rounded-xl border border-white/[0.06] bg-[#07070A] p-3">
                <span className="text-[10px] font-mono uppercase text-neutral-400 block">Dead-Letter Jobs</span>
                <span
                  className={`mt-1 font-mono text-sm font-semibold block ${
                    metricsData.queue.deadLetter > 0 ? "text-rose-400" : "text-neutral-300"
                  }`}
                >
                  {metricsData.queue.deadLetter}
                </span>
              </div>
            </div>

            {metricsData.queue.deadLetterJobs.length > 0 && (
              <div className="rounded-xl border border-rose-500/20 bg-rose-950/10 p-3.5 space-y-2">
                <h3 className="text-xs font-semibold text-rose-300">Failed Background Jobs</h3>
                {metricsData.queue.deadLetterJobs.map((job) => (
                  <div
                    key={job.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-white/10 bg-[#050507] px-3 py-2 text-xs"
                  >
                    <div className="min-w-0">
                      <span className="font-mono font-semibold text-white">{job.type}</span>
                      <p className="text-[11px] text-neutral-400 truncate max-w-md">{job.lastError}</p>
                    </div>
                    <button
                      type="button"
                      disabled={retryingJobId === job.id}
                      onClick={() => void onRetryJob(job.id)}
                      className="rounded border border-white/15 bg-white/[0.05] px-2.5 py-1 text-[11px] text-white hover:bg-white/[0.12] disabled:opacity-40 cursor-pointer"
                    >
                      {retryingJobId === job.id ? "Retrying..." : "Retry"}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : (
          <p className="text-xs text-neutral-500">Loading runtime metrics...</p>
        )}
      </div>
    </div>
  );
}
