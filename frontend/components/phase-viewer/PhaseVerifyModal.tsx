"use client";

import { useState, type FormEvent } from "react";
import { ShieldCheck, Loader2 } from "lucide-react";
import { api, type CompletedPhaseItem } from "@/lib/api";
import { WorkspaceDialog } from "./WorkspaceDialog";

interface PhaseVerifyModalProps {
  projectSlug: string;
  phaseId: string;
  phaseTitle: string;
  onVerified: (payload: {
    currentPhaseIndex?: number;
    completedPhases?: CompletedPhaseItem[];
    completedTasks?: Record<string, string[]>;
  }) => void;
  onClose: () => void;
}

export function PhaseVerifyModal({
  projectSlug,
  phaseId,
  phaseTitle,
  onVerified,
  onClose,
}: PhaseVerifyModalProps) {
  const [summary, setSummary] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ passed: boolean; text: string } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    setFeedback(null);
    try {
      const res = await api.verifyPhase(projectSlug, phaseId, summary);
      setFeedback({ passed: res.verified, text: res.feedback });
      if (res.verified) {
        onVerified(res);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Verification failed");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <WorkspaceDialog title={`Verify Understanding — ${phaseTitle}`} onClose={onClose}>
      <form onSubmit={(e) => void handleSubmit(e)} className="mt-2 space-y-3">
        <p className="text-xs leading-relaxed text-neutral-400">
          Briefly describe what you implemented, tested, or the main engineering trade-off in this phase (30–1,500 chars) to earn a Verified check.
        </p>

        <textarea
          required
          minLength={30}
          maxLength={1500}
          rows={5}
          value={summary}
          onChange={(e) => setSummary(e.target.value)}
          placeholder="Example: Implemented token bucket rate limiting in Redis using an atomic Lua script / transaction, tested burst behavior with curl, and noticed..."
          className="w-full rounded-lg border border-white/10 bg-[#050507] p-3 text-sm text-neutral-200 outline-none focus:border-white/30"
        />

        {error && (
          <div className="rounded-lg border border-red-500/30 bg-red-950/30 p-3 text-xs text-red-300">
            {error}
          </div>
        )}

        {feedback && (
          <div
            className={`rounded-lg border p-3 text-xs leading-relaxed ${
              feedback.passed
                ? "border-emerald-500/30 bg-emerald-950/30 text-emerald-300"
                : "border-amber-500/30 bg-amber-950/30 text-amber-300"
            }`}
          >
            {feedback.text}
          </div>
        )}

        <div className="flex items-center justify-between pt-1">
          <span className="font-mono text-[11px] text-neutral-500">{summary.trim().length}/1500</span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-white/15 px-3 py-1.5 text-xs text-neutral-300 hover:bg-white/[0.06] cursor-pointer"
            >
              {feedback?.passed ? "Done" : "Cancel"}
            </button>
            {!feedback?.passed && (
              <button
                type="submit"
                disabled={submitting || summary.trim().length < 30}
                className="inline-flex items-center gap-1.5 rounded-lg bg-white px-3.5 py-1.5 text-xs font-semibold text-black hover:bg-neutral-200 disabled:opacity-50 cursor-pointer"
              >
                {submitting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ShieldCheck className="h-3.5 w-3.5" />}
                <span>{submitting ? "Checking…" : "Submit Check"}</span>
              </button>
            )}
          </div>
        </div>
      </form>
    </WorkspaceDialog>
  );
}
