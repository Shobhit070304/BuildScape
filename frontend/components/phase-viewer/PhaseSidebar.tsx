"use client";

import { CheckCircle2, RotateCcw, ShieldCheck, X } from "lucide-react";
import type { Phase } from "@/lib/projects";

export function PhaseSidebarItem({
  phase,
  index,
  isActive,
  isCompleted,
  isVerified = false,
  completedTasksCount = 0,
  onClick,
}: {
  phase: Phase;
  index: number;
  isActive: boolean;
  isCompleted: boolean;
  isVerified?: boolean;
  completedTasksCount?: number;
  onClick: () => void;
}) {
  const estTime = phase.estimatedMinutes
    ? phase.estimatedMinutes >= 60
      ? `${Math.round(phase.estimatedMinutes / 60)}h`
      : `${phase.estimatedMinutes}m`
    : null;
  const taskCount = phase.tasks?.length ?? 0;

  return (
    <button
      onClick={onClick}
      className={`group flex w-full cursor-pointer items-start gap-2.5 rounded-lg border p-2 text-left transition-all ${
        isActive
          ? "border-white/20 bg-white/[0.07] text-white shadow-xs"
          : "border-transparent bg-transparent text-neutral-400 hover:bg-white/[0.03] hover:border-white/10 hover:text-neutral-200"
      }`}
    >
      <div className="mt-0.5 shrink-0">
        {isVerified ? (
          <ShieldCheck className="h-4 w-4 text-emerald-400" />
        ) : isCompleted ? (
          <CheckCircle2 className="h-4 w-4 text-emerald-400" />
        ) : (
          <div
            className={`flex h-4 w-4 items-center justify-center rounded-full border font-mono text-[0.6rem] font-bold ${
              isActive
                ? "border-white bg-white text-black"
                : "border-white/15 bg-white/[0.03] text-neutral-400 group-hover:border-white/30 group-hover:text-white"
            }`}
          >
            {index + 1}
          </div>
        )}
      </div>

      <div className="flex-1 min-w-0">
        <span
          className={`block text-[0.8125rem] leading-snug ${
            isActive
              ? "font-semibold text-white"
              : isCompleted
              ? "text-neutral-500 line-through decoration-neutral-700"
              : "text-neutral-300 group-hover:text-white"
          }`}
        >
          {phase.title}
        </span>

        {(estTime || taskCount > 0) && (
          <div className="mt-1 flex items-center gap-1.5 font-mono text-[0.625rem] text-neutral-500 group-hover:text-neutral-400">
            {estTime && <span>{estTime}</span>}
            {estTime && taskCount > 0 && <span>•</span>}
            {taskCount > 0 && (
              <span className={completedTasksCount > 0 ? "text-emerald-400 font-medium" : ""}>
                {completedTasksCount > 0 ? `${completedTasksCount}/${taskCount} tasks` : `${taskCount} tasks`}
              </span>
            )}
          </div>
        )}
      </div>
    </button>
  );
}

interface PhaseNavigationProps {
  track: string;
  phases: Phase[];
  activeIndex: number;
  completedCount: number;
  totalPhases: number;
  progressPct: number;
  hydrated: boolean;
  isCompleted: (phaseId: string) => boolean;
  isVerified: (phaseId: string) => boolean;
  completedTasks: Record<string, string[]>;
  onSelectPhase: (index: number) => void;
  onResetProgress: () => Promise<void>;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export function PhaseSidebar({
  track,
  phases,
  activeIndex,
  completedCount,
  totalPhases,
  progressPct,
  hydrated,
  isCompleted,
  isVerified,
  completedTasks,
  onSelectPhase,
  onResetProgress,
  mobileOpen,
  onCloseMobile,
}: PhaseNavigationProps) {
  return (
    <>
      <aside className="hidden w-64 shrink-0 flex-col overflow-hidden border-r border-white/[0.08] bg-[#0A0A0E] md:flex">
        <div className="shrink-0 border-b border-white/[0.08] p-4">
          <div className="mb-2.5 flex items-center justify-between">
            <span className="font-mono text-[0.6875rem] font-semibold uppercase tracking-wider text-neutral-400">
              {track}
            </span>
            <span className="font-mono text-xs text-neutral-400">
              {hydrated ? completedCount : 0}/{totalPhases}
            </span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/[0.06]">
            <div
              className="h-full rounded-full bg-white transition-all duration-500 ease-out"
              style={{ width: hydrated ? `${progressPct}%` : "0%" }}
            />
          </div>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto p-2">
          {phases.map((phase, i) => (
            <PhaseSidebarItem
              key={phase.id}
              phase={phase}
              index={i}
              isActive={i === activeIndex}
              isCompleted={hydrated && isCompleted(phase.id)}
              isVerified={hydrated && isVerified(phase.id)}
              completedTasksCount={completedTasks[phase.id]?.length ?? 0}
              onClick={() => onSelectPhase(i)}
            />
          ))}
        </nav>

        {hydrated && completedCount > 0 && (
          <div className="shrink-0 border-t border-white/[0.08] p-3 px-4">
            <button
              onClick={() => void onResetProgress()}
              className="flex cursor-pointer items-center gap-1.5 text-xs text-neutral-500 transition-colors hover:text-neutral-300"
            >
              <RotateCcw className="h-3 w-3" />
              Reset phase checkboxes
            </button>
          </div>
        )}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex md:hidden" role="dialog" aria-modal="true" aria-label="Project phases navigation">
          <div className="fixed inset-0 bg-black/80 backdrop-blur-sm transition-opacity" onClick={onCloseMobile} />
          <div className="relative flex w-full max-w-xs flex-1 flex-col border-r border-white/[0.08] bg-[#0A0A0E] shadow-2xl">
            <div className="flex items-center justify-between border-b border-white/[0.08] p-4">
              <div className="min-w-0 pr-2">
                <span className="font-mono text-[0.6875rem] font-semibold uppercase tracking-wider text-neutral-400">
                  {track}
                </span>
              </div>
              <button
                type="button"
                onClick={onCloseMobile}
                className="shrink-0 rounded-lg p-1.5 text-neutral-400 hover:bg-white/[0.06] hover:text-white"
                aria-label="Close phases menu"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="border-b border-white/[0.08] px-4 py-3">
              <div className="mb-1.5 flex justify-between text-[0.7rem] text-neutral-400">
                <span>Progress</span>
                <span className="font-mono text-white">
                  {hydrated ? completedCount : 0}/{totalPhases}
                </span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/[0.06]">
                <div
                  className="h-full rounded-full bg-white transition-all duration-300"
                  style={{ width: hydrated ? `${progressPct}%` : "0%" }}
                />
              </div>
            </div>

            <nav className="flex-1 space-y-1 overflow-y-auto p-3">
              {phases.map((phase, i) => (
                <PhaseSidebarItem
                  key={phase.id}
                  phase={phase}
                  index={i}
                  isActive={i === activeIndex}
                  isCompleted={hydrated && isCompleted(phase.id)}
                  isVerified={hydrated && isVerified(phase.id)}
                  completedTasksCount={completedTasks[phase.id]?.length ?? 0}
                  onClick={() => {
                    onSelectPhase(i);
                    onCloseMobile();
                  }}
                />
              ))}
            </nav>

            {hydrated && completedCount > 0 && (
              <div className="shrink-0 border-t border-white/[0.08] p-3 px-4">
                <button
                  type="button"
                  onClick={() => void onResetProgress()}
                  className="flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-white/10 py-2 text-xs text-neutral-400 transition-colors hover:text-white"
                >
                  <RotateCcw className="h-3 w-3" />
                  Reset phase checkboxes
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
