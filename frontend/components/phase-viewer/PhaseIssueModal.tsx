"use client";

import type { FormEvent } from "react";
import type { CurriculumIssueCategory } from "@/lib/api";
import { WorkspaceDialog } from "./WorkspaceDialog";

interface PhaseIssueModalProps {
  issueCategory: CurriculumIssueCategory;
  issueMessage: string;
  issueSaving: boolean;
  issueFeedback: string;
  onChangeCategory: (cat: CurriculumIssueCategory) => void;
  onChangeMessage: (msg: string) => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => Promise<void>;
  onClose: () => void;
}

export function PhaseIssueModal({
  issueCategory,
  issueMessage,
  issueSaving,
  issueFeedback,
  onChangeCategory,
  onChangeMessage,
  onSubmit,
  onClose,
}: PhaseIssueModalProps) {
  return (
    <WorkspaceDialog title="Report a curriculum issue" onClose={onClose}>
      <form onSubmit={(event) => void onSubmit(event)}>
        <p className="mb-3 mt-1 text-xs text-neutral-400">Tell the team what needs fixing in this phase.</p>
        <div className="grid items-start gap-3 sm:grid-cols-[180px_minmax(0,1fr)]">
          <select
            aria-label="Issue category"
            value={issueCategory}
            onChange={(event) => onChangeCategory(event.target.value as CurriculumIssueCategory)}
            className="h-10 w-full self-start rounded-lg border border-white/10 bg-[#050507] p-2 text-xs text-neutral-200 outline-none focus:border-white/30"
          >
            <option value="unclear">Unclear instructions</option>
            <option value="broken">Broken link or code</option>
            <option value="outdated">Outdated information</option>
            <option value="other">Other</option>
          </select>
          <textarea
            aria-label="Describe the curriculum issue"
            required
            minLength={1}
            maxLength={2000}
            rows={4}
            value={issueMessage}
            onChange={(event) => onChangeMessage(event.target.value)}
            className="min-w-0 w-full rounded-lg border border-white/10 bg-[#050507] p-3 text-sm text-neutral-200 outline-none focus:border-white/30"
            placeholder="Describe the problem (up to 2,000 characters)…"
          />
        </div>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          <p aria-live="polite" className="text-xs text-neutral-400">
            {issueFeedback}
          </p>
          <button
            type="submit"
            disabled={issueSaving || !issueMessage.trim()}
            className="rounded-lg bg-white px-3 py-2 text-xs font-semibold text-black hover:bg-neutral-200 disabled:opacity-50 cursor-pointer"
          >
            {issueSaving ? "Sending…" : "Send report"}
          </button>
        </div>
      </form>
    </WorkspaceDialog>
  );
}
