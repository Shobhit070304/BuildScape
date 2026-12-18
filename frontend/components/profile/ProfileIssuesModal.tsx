"use client";

import { X } from "lucide-react";
import type { CurriculumIssueStatus, UserReportedIssue } from "@/lib/api";

const STATUS_STYLES: Record<CurriculumIssueStatus, { label: string; badge: string }> = {
  open: { label: "Pending Review", badge: "border-amber-800/50 bg-amber-950/30 text-amber-300" },
  in_review: { label: "In Review", badge: "border-sky-800/50 bg-sky-950/30 text-sky-300" },
  resolved: { label: "Resolved", badge: "border-emerald-800/50 bg-emerald-950/30 text-emerald-300" },
};

export function ProfileIssuesModal({
  issues,
  onClose,
}: {
  issues: UserReportedIssue[];
  onClose: () => void;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
      <div className="w-full max-w-xl rounded-2xl border border-white/10 bg-[#0A0A0E] p-6 shadow-2xl max-h-[80vh] overflow-y-auto">
        <div className="flex items-center justify-between pb-3 border-b border-white/8 mb-4">
          <h3 className="font-sans text-base font-bold text-white">Your Reported Issues</h3>
          <button type="button" onClick={onClose} className="text-neutral-400 hover:text-white cursor-pointer">
            <X className="h-4 w-4" />
          </button>
        </div>

        {issues.length === 0 ? (
          <p className="text-xs text-neutral-400 text-center py-8">
            You haven&apos;t reported any curriculum issues yet.
          </p>
        ) : (
          <div className="space-y-3">
            {issues.map((issue) => {
              const statusInfo = STATUS_STYLES[issue.status] || STATUS_STYLES.open;
              return (
                <div key={issue._id} className="rounded-xl border border-white/8 bg-surface-card p-3.5 text-xs">
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="font-semibold text-white">
                      {typeof issue.projectId === "object" && issue.projectId !== null
                        ? issue.projectId.title
                        : "Curriculum Phase"}
                    </span>
                    <span className={`rounded px-1.5 py-0.5 text-[10px] font-mono border ${statusInfo.badge}`}>
                      {statusInfo.label}
                    </span>
                  </div>
                  <p className="text-neutral-300">{issue.message}</p>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
