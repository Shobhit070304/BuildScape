"use client";

import { useState, useEffect, useRef, useMemo, useCallback } from "react";
import type { FormEvent, ReactNode } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import {
  CheckCircle2,
  Circle,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  RotateCcw,
  Trophy,
  FileText,
  Flag,
  Save,
  X,
  Sparkles,
  Layers,
  Trash2,
  Clock,
  Check,
  MessageSquare,
  Download,
  Lightbulb,
} from "lucide-react";
import type { Project, Phase } from "@/lib/projects";
import type { ProgressController } from "@/hooks/useProgress";
import { useAuth } from "@/context/AuthContext";
import { AssistantDrawer } from "./AssistantDrawer";
import { trackProductEvent } from "@/lib/analytics";
import { MarkdownContent } from "./MarkdownContent";
import { api, type CurriculumIssueCategory } from "@/lib/api";
import {
  extractPhaseDecisions,
  extractReflectionQuestions,
  downloadProjectNotesMarkdown,
} from "@/lib/phaseUtils";

function PhaseSidebarItem({
  phase,
  index,
  isActive,
  isCompleted,
  completedTasksCount = 0,
  onClick,
}: {
  phase: Phase;
  index: number;
  isActive: boolean;
  isCompleted: boolean;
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
      {/* Phase number / check icon */}
      <div className="mt-0.5 shrink-0">
        {isCompleted ? (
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

function WorkspaceDialog({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const focusable = () => Array.from(dialog.querySelectorAll<HTMLElement>(
      'button:not([disabled]), textarea:not([disabled]), select:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])'
    ));
    (focusable()[0] ?? dialog).focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onCloseRef.current();
        return;
      }
      if (event.key !== "Tab") return;
      const items = focusable();
      if (!items.length) {
        event.preventDefault();
        dialog.focus();
      } else if (event.shiftKey && document.activeElement === items[0]) {
        event.preventDefault();
        items[items.length - 1].focus();
      } else if (!event.shiftKey && document.activeElement === items[items.length - 1]) {
        event.preventDefault();
        items[0].focus();
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = previousOverflow;
      previousFocus?.focus();
    };
  }, []);

  return createPortal(
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center overflow-y-auto bg-black/80 p-4 backdrop-blur-sm"
      onMouseDown={(event) => { if (event.target === event.currentTarget) onCloseRef.current(); }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="workspace-dialog-title"
        tabIndex={-1}
        className="relative max-h-[calc(100dvh-2rem)] w-full max-w-2xl overflow-y-auto rounded-xl border border-white/10 bg-[#0A0A0E] p-4 shadow-2xl sm:p-6 text-neutral-100"
      >
        <button
          type="button"
          onClick={() => onCloseRef.current()}
          aria-label="Close dialog"
          className="absolute right-3.5 top-3.5 rounded-lg p-1 text-neutral-400 transition-colors hover:bg-white/[0.06] hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>
        <h2 id="workspace-dialog-title" className="pr-8 font-serif text-base font-semibold text-white">{title}</h2>
        {children}
      </div>
    </div>,
    document.body
  );
}

interface PhaseViewerProps {
  project: Project;
  initialPhaseId?: string;
  progress: ProgressController;
}

export function PhaseViewer({ project, initialPhaseId, progress }: PhaseViewerProps) {
  const getInitialIdx = () => {
    if (!initialPhaseId) return 0;
    const idx = project.phases.findIndex(
      (p) => p.id === initialPhaseId || String(p.orderIndex) === initialPhaseId
    );
    return idx !== -1 ? idx : 0;
  };

  const [activeIndex, setActiveIndex] = useState(getInitialIdx);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [notesOpen, setNotesOpen] = useState(false);
  const [note, setNote] = useState("");
  const [savedNote, setSavedNote] = useState("");
  const [noteLoading, setNoteLoading] = useState(false);
  const [noteSaving, setNoteSaving] = useState(false);
  const [noteMessage, setNoteMessage] = useState("");
  const [noteMode, setNoteMode] = useState<"write" | "preview">("write");
  const [activeTaskId, setActiveTaskId] = useState<string | null>(null);
  const [decisionsOpen, setDecisionsOpen] = useState(false);
  const [exportingAllNotes, setExportingAllNotes] = useState(false);
  const [issueOpen, setIssueOpen] = useState(false);
  const [assistantOpen, setAssistantOpen] = useState(false);
  const [assistantInitialDraft, setAssistantInitialDraft] = useState<string | null>(null);
  const [issueCategory, setIssueCategory] = useState<CurriculumIssueCategory>("unclear");
  const [issueMessage, setIssueMessage] = useState("");
  const [issueSaving, setIssueSaving] = useState(false);
  const [issueFeedback, setIssueFeedback] = useState("");
  const savedPhaseRestored = useRef(false);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const { user } = useAuth();
  const {
    enrolled,
    currentPhaseIndex,
    completed,
    completedTasks,
    hydrated,
    togglePhase,
    toggleTask,
    isTaskCompleted,
    isCompleted,
    clearProgress,
    setActivePhase,
    guestPreview,
  } = progress;

  const activePhase = project.phases[activeIndex];
  const totalPhases = project.phases.length;
  const completedCount = completed.length;
  const progressPct = totalPhases > 0 ? (completedCount / totalPhases) * 100 : 0;
  const allDone = completedCount === totalPhases;

  const phaseDecisions = useMemo(
    () => (activePhase ? extractPhaseDecisions(activePhase.content) : []),
    [activePhase]
  );
  const reflectionQuestions = useMemo(
    () => (activePhase ? extractReflectionQuestions(activePhase.content) : []),
    [activePhase]
  );
  const currentActiveTaskId = activePhase?.tasks?.some((t) => t.id === activeTaskId)
    ? activeTaskId
    : (activePhase?.tasks?.[0]?.id ?? null);

  const [tourStep, setTourStep] = useState<number | null>(null);
  const sampleEventSent = useRef(false);
  const tourSteps = [
    { title: "Choose a phase", body: "Use this list to move through the build. Your place is saved in this browser." },
    { title: "Build in your editor", body: "Follow the short guide, then make the changes in your own Node.js project." },
    { title: "Keep track as you go", body: "Check off tasks when you finish them. These are personal notes, not automatic code tests." },
    { title: "Ready for a full build?", body: "This sample stays on this device. Create an account to save progress on one of the full projects." },
  ];

  useEffect(() => {
    if (!guestPreview) return;
    if (!sampleEventSent.current) {
      trackProductEvent("sample_opened", project.slug);
      sampleEventSent.current = true;
    }
    let cancelled = false;
    let showTour = false;
    try { showTour = localStorage.getItem("buildscape:sample-tour:v1") !== "done"; } catch { showTour = true; }
    if (showTour) queueMicrotask(() => { if (!cancelled) setTourStep(0); });
    return () => { cancelled = true; };
  }, [guestPreview, project.slug]);

  const finishTour = (completed = false) => {
    try { localStorage.setItem("buildscape:sample-tour:v1", "done"); } catch { /* Tour remains dismissible in memory. */ }
    setTourStep(null);
    if (guestPreview && completed) trackProductEvent("sample_tour_completed", project.slug);
  };

  const toggleTrackedTask = async (phaseId: string, taskId: string, taskIds: string[]) => {
    const wasCompleted = isTaskCompleted(phaseId, taskId);
    const saved = await toggleTask(phaseId, taskId, taskIds);
    if (saved && !wasCompleted) {
      if (guestPreview) trackProductEvent("sample_task_completed", project.slug);
      else if (taskIds.length > 0 && taskIds.every((id) => id === taskId || isTaskCompleted(phaseId, id))) {
        trackProductEvent("phase_completed", project.slug);
      }
    }
  };

  useEffect(() => {
    if (initialPhaseId) {
      const idx = project.phases.findIndex(
        (p) => p.id === initialPhaseId || String(p.orderIndex) === initialPhaseId
      );
      // The URL phase is external navigation state and must update the selected phase.
      if (idx !== -1) {
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setActiveIndex(idx);
        if (hydrated && enrolled) {
          setActivePhase(project.phases[idx].id, idx);
        }
      }
    }
  }, [initialPhaseId, project.phases, hydrated, enrolled, setActivePhase]);

  useEffect(() => {
    if (!hydrated || initialPhaseId) return;
    if (!enrolled) { savedPhaseRestored.current = false; return; }
    if (savedPhaseRestored.current) return;
    // Restore the server-saved active phase after progress hydration.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (currentPhaseIndex >= 0 && currentPhaseIndex < project.phases.length) setActiveIndex(currentPhaseIndex);
    savedPhaseRestored.current = true;
  }, [hydrated, enrolled, currentPhaseIndex, initialPhaseId, project.phases.length]);

  useEffect(() => {
    scrollContainerRef.current?.scrollTo({ top: 0, behavior: "instant" });
  }, [activeIndex]);

  useEffect(() => {
    if (!notesOpen || !user || !enrolled || !activePhase) return;
    let cancelled = false;
    // Entering a phase starts an asynchronous note request.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setNoteLoading(true);
    setNoteMessage("");
    api.getPhaseNote(project.slug, activePhase.id)
      .then((result) => {
        if (!cancelled) {
          setNote(result.content);
          setSavedNote(result.content);
        }
      })
      .catch((error) => { if (!cancelled) setNoteMessage(error instanceof Error ? error.message : "Could not load note"); })
      .finally(() => { if (!cancelled) setNoteLoading(false); });
    return () => { cancelled = true; };
  }, [notesOpen, user, enrolled, activePhase, project.slug]);

  useEffect(() => {
    const container = scrollContainerRef.current;
    const tasks = activePhase?.tasks;
    if (!container || !tasks || tasks.length === 0) return;

    const syncActiveTaskOnScroll = () => {
      const containerTop = container.getBoundingClientRect().top;
      let nextId = tasks[0].id;
      for (const task of tasks) {
        const el = document.getElementById(task.id);
        if (el && el.getBoundingClientRect().top <= containerTop + 140) {
          nextId = task.id;
        }
      }
      setActiveTaskId(nextId);
    };

    container.addEventListener("scroll", syncActiveTaskOnScroll, { passive: true });
    return () => container.removeEventListener("scroll", syncActiveTaskOnScroll);
  }, [activePhase]);

  const jumpToTask = (taskId: string) => {
    setActiveTaskId(taskId);
    const target = document.getElementById(taskId);
    if (target) {
      target.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  const goTo = useCallback((i: number) => {
    if (i >= 0 && i < totalPhases) {
      if (notesOpen && note !== savedNote) {
        if (!window.confirm("You have unsaved changes in your note. Discard them?")) return;
      }
      setActiveIndex(i);
      setMobileDrawerOpen(false);
      setNotesOpen(false);
      setNoteMode("write");
      setIssueOpen(false);
      setIssueMessage("");
      setIssueCategory("unclear");
      setDecisionsOpen(false);
      setAssistantInitialDraft(null);
      if (hydrated && enrolled) setActivePhase(project.phases[i].id, i);
      setNoteMessage("");
      setIssueFeedback("");
    }
  }, [totalPhases, notesOpen, note, savedNote, hydrated, enrolled, setActivePhase, project.phases]);

  const handleCloseNotes = useCallback(() => {
    if (note !== savedNote) {
      if (!window.confirm("You have unsaved changes in your note. Discard them?")) return;
    }
    setNotesOpen(false);
  }, [note, savedNote]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        return;
      }

      if (notesOpen || issueOpen || assistantOpen) {
        if (event.key === "n" && notesOpen) {
          event.preventDefault();
          handleCloseNotes();
        }
        return;
      }

      if (event.key === "[") {
        event.preventDefault();
        goTo(activeIndex - 1);
      } else if (event.key === "]") {
        event.preventDefault();
        goTo(activeIndex + 1);
      } else if (event.key === "n" && enrolled && !guestPreview && activePhase) {
        event.preventDefault();
        setNotesOpen(true);
        setIssueOpen(false);
        setAssistantOpen(false);
      } else if (event.key === "a" && enrolled && !guestPreview && activePhase) {
        event.preventDefault();
        setAssistantInitialDraft(null);
        setAssistantOpen(true);
        setNotesOpen(false);
        setIssueOpen(false);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [activeIndex, goTo, handleCloseNotes, enrolled, guestPreview, activePhase, notesOpen, issueOpen, assistantOpen]);

  const handleToggleActivePhase = async () => {
    if (!activePhase) return;
    const activePhaseTaskIds = activePhase.tasks?.map((item) => item.id) ?? [];
    const wasCompleted = isCompleted(activePhase.id);
    const saved = await togglePhase(activePhase.id, activePhaseTaskIds);
    if (saved && !wasCompleted && !guestPreview) trackProductEvent("phase_completed", project.slug);
    // Do not auto-switch phase on completion: user remains on the current phase
  };

  const saveNote = async () => {
    if (!activePhase) return;
    setNoteSaving(true);
    setNoteMessage("");
    try {
      await api.savePhaseNote(project.slug, activePhase.id, note);
      setSavedNote(note);
      setNoteMessage("Note saved.");
    } catch (error) {
      setNoteMessage(error instanceof Error ? error.message : "Could not save note");
    } finally { setNoteSaving(false); }
  };

  const clearNote = async () => {
    if (!note && !savedNote) return;
    if (!window.confirm("Are you sure you want to delete your note for this phase?")) return;
    if (!activePhase) return;
    setNoteSaving(true);
    setNoteMessage("");
    try {
      await api.savePhaseNote(project.slug, activePhase.id, "");
      setNote("");
      setSavedNote("");
      setNoteMessage("Note deleted.");
    } catch (error) {
      setNoteMessage(error instanceof Error ? error.message : "Could not delete note");
    } finally { setNoteSaving(false); }
  };

  const exportNoteMarkdown = () => {
    if (!activePhase || !note.trim()) return;
    const header = `# ${project.title} — ${activePhase.title}\n\n`;
    const blob = new Blob([header + note], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${project.slug}-${activePhase.id}-notes.md`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const exportAllNotes = async () => {
    setExportingAllNotes(true);
    setNoteMessage("");
    try {
      const data = await api.exportProjectNotes(project.slug);
      if (data.notes.length === 0) {
        setNoteMessage("Save at least one note before exporting all project notes.");
        return;
      }
      downloadProjectNotesMarkdown(data);
      setNoteMessage(`Exported notes from ${data.notes.length} phase${data.notes.length === 1 ? "" : "s"}.`);
    } catch (error) {
      setNoteMessage(error instanceof Error ? error.message : "Could not export project notes");
    } finally {
      setExportingAllNotes(false);
    }
  };

  const openAssistantWithQuestion = (question: string) => {
    setAssistantInitialDraft(
      `Let's check my understanding on this reflection question:\n> ${question}\n\nHere is my reasoning:\n`
    );
    setAssistantOpen(true);
    setNotesOpen(false);
    setIssueOpen(false);
  };

  const submitIssue = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!activePhase) return;
    setIssueSaving(true);
    setIssueFeedback("");
    try {
      await api.reportPhaseIssue(project.slug, activePhase.id, { category: issueCategory, message: issueMessage });
      setIssueMessage("");
      setIssueFeedback("Thanks. Your report was sent to the curriculum team.");
    } catch (error) {
      setIssueFeedback(error instanceof Error ? error.message : "Could not submit report");
    } finally { setIssueSaving(false); }
  };

  if (!activePhase) {
    return (
      <div className="flex min-h-[70vh] items-center justify-center bg-[#050507] p-6 text-center text-neutral-400">
        <div className="space-y-3">
          <p className="text-sm text-white font-semibold">No curriculum phases published for this project yet.</p>
          <Link href="/projects" className="inline-block rounded-lg border border-white/15 px-3 py-1.5 text-xs text-neutral-200 hover:bg-white/10">
            Browse Projects
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-[calc(100dvh-2.75rem)] overflow-hidden bg-[#050507]">
      {/* ── Sidebar ── */}
      <aside className="hidden w-64 shrink-0 flex-col overflow-hidden border-r border-white/[0.08] bg-[#0A0A0E] md:flex">
        {/* Progress & Track Header */}
        <div className="shrink-0 border-b border-white/[0.08] p-4">
          <div className="mb-2.5 flex items-center justify-between">
            <span className="font-mono text-[0.6875rem] font-semibold uppercase tracking-wider text-neutral-400">
              {project.track}
            </span>
            <span className="font-mono text-xs text-neutral-400">
              {hydrated ? completedCount : 0}/{totalPhases}
            </span>
          </div>

          {/* Progress bar */}
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/[0.06]">
            <div
              className="h-full rounded-full bg-white transition-all duration-500 ease-out"
              style={{ width: hydrated ? `${progressPct}%` : "0%" }}
            />
          </div>
        </div>

        {/* Phase list */}
        <nav className="flex-1 space-y-1 overflow-y-auto p-2">
          {project.phases.map((phase, i) => (
            <PhaseSidebarItem
              key={phase.id}
              phase={phase}
              index={i}
              isActive={i === activeIndex}
              isCompleted={hydrated && isCompleted(phase.id)}
              completedTasksCount={completedTasks[phase.id]?.length ?? 0}
              onClick={() => goTo(i)}
            />
          ))}
        </nav>

        {/* Reset progress */}
        {hydrated && completedCount > 0 && (
          <div className="shrink-0 border-t border-white/[0.08] p-3 px-4">
            <button
              onClick={async () => {
                if (!window.confirm("Are you sure you want to reset your completed phase checkboxes for this project?")) return;
                if (await clearProgress()) goTo(0);
              }}
              className="flex cursor-pointer items-center gap-1.5 text-xs text-neutral-500 transition-colors hover:text-neutral-300"
            >
              <RotateCcw className="h-3 w-3" />
              Reset phase checkboxes
            </button>
          </div>
        )}
      </aside>

      {/* ── Main content ── */}
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden bg-[#050507]">
        {/* Phase header bar */}
        <div className="flex min-h-12 shrink-0 flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] bg-[#0A0A0E] px-3 py-2 sm:px-4 md:flex-nowrap md:gap-4 md:px-6 md:py-0">
          <div className="flex min-w-0 flex-1 items-center gap-2 md:gap-3">
            {/* Mobile drawer trigger */}
            <button
              type="button"
              onClick={() => setMobileDrawerOpen(true)}
              className="inline-flex md:hidden shrink-0 items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.04] px-2.5 py-1 text-xs text-neutral-200 hover:border-white/20 hover:text-white"
              aria-label="Open phase navigation drawer"
            >
              <Layers className="h-3.5 w-3.5 text-neutral-300" />
              <span>Phases ({activeIndex + 1}/{totalPhases})</span>
            </button>

            <span className="hidden whitespace-nowrap font-mono text-[0.7rem] text-neutral-400 md:inline">
              Phase {activeIndex + 1}/{totalPhases}
            </span>
            <h1 className="truncate font-serif text-[0.9375rem] font-semibold text-white">
              {activePhase.title}
            </h1>
          </div>

          {/* Differentiated Right Action Buttons */}
          <div className="flex flex-wrap items-center justify-end gap-2">
            {enrolled && hydrated && !guestPreview && (
              <>
                {/* Notes Button */}
                <button
                  type="button"
                  onClick={() => {
                    if (notesOpen) {
                      handleCloseNotes();
                    } else {
                      setNotesOpen(true);
                      setIssueOpen(false);
                      setAssistantOpen(false);
                    }
                  }}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.04] px-2.5 py-1.5 text-xs text-neutral-300 hover:bg-white/[0.08] hover:text-white transition-all cursor-pointer"
                  aria-haspopup="dialog"
                  aria-expanded={notesOpen}
                  title="Toggle Notes (n)"
                >
                  <FileText className="h-3.5 w-3.5 text-amber-400" />
                  <span>Notes</span>
                </button>

                {/* Report Issue Button: Ghost Outline */}
                <button
                  type="button"
                  onClick={() => { setIssueOpen((open) => !open); setNotesOpen(false); setAssistantOpen(false); }}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-transparent bg-transparent px-2.5 py-1.5 text-xs text-neutral-400 hover:border-white/10 hover:bg-white/[0.03] hover:text-neutral-200 transition-all cursor-pointer"
                  aria-haspopup="dialog"
                  aria-expanded={issueOpen}
                >
                  <Flag className="h-3.5 w-3.5 text-neutral-500" />
                  <span>Report</span>
                </button>

                {/* Community Discussions Link */}
                <Link
                  href={`/discussions?projectSlug=${encodeURIComponent(project.slug)}`}
                  target="_blank"
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-transparent bg-transparent px-2.5 py-1.5 text-xs text-neutral-400 hover:border-white/10 hover:bg-white/[0.03] hover:text-neutral-200 transition-all cursor-pointer"
                  title="View community discussions for this project"
                >
                  <MessageSquare className="h-3.5 w-3.5 text-neutral-500" />
                  <span className="hidden sm:inline">Discuss</span>
                </Link>

                {/* AI Assistant Button */}
                <button
                  type="button"
                  onClick={() => { setAssistantInitialDraft(null); setAssistantOpen(true); setNotesOpen(false); setIssueOpen(false); }}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-white/20 bg-white/[0.08] px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/[0.14] transition-all shadow-[0_0_15px_rgba(255,255,255,0.06)] cursor-pointer"
                  aria-haspopup="dialog"
                  aria-expanded={assistantOpen}
                  title="Open AI Assistant (a)"
                >
                  <Sparkles className="h-3.5 w-3.5 text-white animate-pulse" />
                  <span>AI Assistant</span>
                </button>
              </>
            )}

            {/* Mark Complete CTA Button */}
            {hydrated && (
              <button
                onClick={() => void handleToggleActivePhase()}
                className={`inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-all ${
                  isCompleted(activePhase.id)
                    ? "border border-emerald-500/30 bg-emerald-950/20 text-emerald-400 hover:bg-emerald-950/30"
                    : "bg-white text-black hover:bg-neutral-200 shadow-[0_0_20px_rgba(255,255,255,0.12)] active:scale-95"
                }`}
              >
                {isCompleted(activePhase.id) ? (
                  <>
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                    <span>Completed</span>
                  </>
                ) : (
                  <>
                    <Circle className="h-3.5 w-3.5" />
                    <span>Mark Complete</span>
                  </>
                )}
              </button>
            )}
          </div>
        </div>

        {/* Markdown content container with ref for scroll-to-top */}
        <div
          ref={scrollContainerRef}
          className="flex-1 overflow-y-auto px-4 py-5 sm:px-6 sm:py-8 lg:px-8 lg:py-10"
        >
          {/* Centered content wrapper with Right-Side Tasks Rail */}
          <div className="mx-auto max-w-7xl flex gap-8 items-start">
            {/* Main content column */}
            <div className="flex-1 min-w-0">
              {allDone && hydrated && (
                <div className="mb-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 rounded-xl border border-emerald-500/30 bg-[#0A0A0E] p-4 sm:p-5 shadow-lg">
                  <div className="flex items-start gap-3.5">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-emerald-500/40 bg-emerald-950/60 text-emerald-400 mt-0.5">
                      <Trophy className="h-5 w-5" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h4 className="text-sm font-semibold text-emerald-300">
                          {guestPreview ? "Sample checklist complete" : "All Phases Completed!"}
                        </h4>
                      </div>
                      <p className="text-xs text-neutral-300 mt-1 max-w-xl leading-relaxed">
                        {guestPreview
                          ? "This sample checklist is saved in this browser. Build and test your project locally as you go."
                          : "You have marked all phases of this project guide complete. Keep building and experimenting in your own environment!"}
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {/* Phase summary callout — "What we will achieve" */}
              {activePhase.summary && (
                <div className="mb-7 rounded-xl border border-white/[0.08] bg-[#0A0A0E] p-5 sm:p-6 shadow-sm relative overflow-hidden">
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <p className="font-mono text-[0.6875rem] font-bold uppercase tracking-widest text-neutral-300">
                      Phase Focus & What You Will Achieve
                    </p>
                    {activePhase.estimatedMinutes && (
                      <span className="inline-flex items-center gap-1 font-mono text-[0.6875rem] text-neutral-400">
                        <Clock className="h-3 w-3" />
                        {activePhase.estimatedMinutes >= 60
                          ? `${Math.round(activePhase.estimatedMinutes / 60)}h estimated`
                          : `${activePhase.estimatedMinutes}m estimated`}
                      </span>
                    )}
                  </div>
                  <p className="text-sm leading-relaxed text-neutral-200">
                    {activePhase.summary}
                  </p>
                </div>
              )}

              {/* Mobile/Tablet Compact Milestones Bar (Only shown on screens < xl) */}
              {activePhase.tasks && activePhase.tasks.length > 0 && (() => {
                const phaseTasks = activePhase.tasks;
                const activePhaseTaskIds = phaseTasks.map((t) => t.id);
                const completedCountForPhase = phaseTasks.filter((t) =>
                  isTaskCompleted(activePhase.id, t.id)
                ).length;
                const allPhaseTasksDone = completedCountForPhase === phaseTasks.length;

                return (
                  <div className="xl:hidden mb-6 rounded-xl border border-white/[0.08] bg-[#0A0A0E] p-4 shadow-sm">
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2">
                        <Layers className="h-4 w-4 text-white" />
                        <span className="font-mono text-xs font-semibold uppercase tracking-wider text-white">
                          Phase Milestones
                        </span>
                        {allPhaseTasksDone && (
                          <span className="rounded bg-emerald-500/10 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-emerald-400 border border-emerald-500/20">
                            Completed
                          </span>
                        )}
                      </div>
                      <span className="font-mono text-xs text-neutral-400">
                        {completedCountForPhase}/{phaseTasks.length} done
                      </span>
                    </div>

                    <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-white/[0.06]">
                      <div
                        className="h-full rounded-full bg-emerald-400 transition-all duration-300"
                        style={{ width: `${(completedCountForPhase / phaseTasks.length) * 100}%` }}
                      />
                    </div>

                    <div className="mt-3.5 space-y-2">
                      {phaseTasks.map((task) => {
                        const done = isTaskCompleted(activePhase.id, task.id);
                        return (
                          <div
                            key={task.id}
                            className={`flex w-full items-start gap-2.5 rounded-lg border p-2 text-left transition-all ${
                              done
                                ? "border-emerald-500/20 bg-emerald-950/10 text-neutral-400"
                                : "border-white/[0.06] bg-[#050507] text-neutral-200 hover:border-white/20"
                            }`}
                          >
                            <button
                              type="button"
                              disabled={!enrolled}
                              onClick={() => void toggleTrackedTask(activePhase.id, task.id, activePhaseTaskIds)}
                              aria-label={done ? `Mark ${task.title} incomplete` : `Mark ${task.title} complete`}
                              className="mt-0.5 shrink-0 cursor-pointer disabled:cursor-not-allowed disabled:opacity-40"
                            >
                              <div
                                className={`flex h-4 w-4 items-center justify-center rounded-full border transition-all ${
                                  done
                                    ? "border-emerald-500 bg-emerald-500 text-black shadow-xs"
                                    : "border-white/25 bg-white/[0.03] text-transparent"
                                }`}
                              >
                                <Check className="h-2.5 w-2.5 stroke-[3]" />
                              </div>
                            </button>
                            <button
                              type="button"
                              onClick={() => jumpToTask(task.id)}
                              className={`flex-1 text-left text-xs leading-snug cursor-pointer hover:text-white ${
                                done
                                  ? "line-through decoration-neutral-700 text-neutral-500"
                                  : "text-neutral-200"
                              }`}
                            >
                              {task.title}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })()}

              {phaseDecisions.length > 0 && (
                <div className="mb-6 rounded-xl border border-white/10 bg-[#0A0A0E]">
                  <button
                    type="button"
                    onClick={() => setDecisionsOpen((open) => !open)}
                    className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-white/[0.03] cursor-pointer"
                    aria-expanded={decisionsOpen}
                  >
                    <div className="flex items-center gap-2">
                      <Lightbulb className="h-4 w-4 shrink-0 text-amber-400" />
                      <span className="font-mono text-xs font-semibold text-white">
                        Architecture Decisions in This Phase
                      </span>
                      <span className="rounded border border-white/10 bg-[#050507] px-1.5 py-0.5 font-mono text-[10px] text-neutral-400">
                        {phaseDecisions.length}
                      </span>
                    </div>
                    <ChevronDown
                      className={`h-4 w-4 text-neutral-400 transition-transform ${
                        decisionsOpen ? "rotate-180" : ""
                      }`}
                    />
                  </button>
                  {decisionsOpen && (
                    <div className="space-y-3 border-t border-white/[0.08] px-4 py-3.5">
                      {phaseDecisions.map((decision, idx) => (
                        <div key={`${decision.title}-${idx}`} className="rounded-lg border border-white/[0.06] bg-[#050507] p-3">
                          <div className="mb-1 text-xs font-semibold text-amber-300">
                            {decision.title}
                          </div>
                          <p className="text-xs leading-relaxed text-neutral-300">
                            {decision.body}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              <MarkdownContent>{activePhase.content}</MarkdownContent>

              {reflectionQuestions.length > 0 && (
                <section className="mt-8 rounded-xl border border-white/10 bg-[#0A0A0E] p-4 sm:p-5">
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] pb-3">
                    <div>
                      <h3 className="font-mono text-xs font-semibold uppercase tracking-wider text-white">
                        Check Your Understanding
                      </h3>
                      <p className="mt-0.5 text-xs text-neutral-400">
                        Talk through these engineering tradeoffs before moving to the next phase.
                      </p>
                    </div>
                  </div>
                  <div className="space-y-2.5">
                    {reflectionQuestions.map((question, idx) => (
                      <div
                        key={idx}
                        className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-lg border border-white/[0.07] bg-[#050507] px-3.5 py-3"
                      >
                        <p className="text-xs sm:text-sm leading-relaxed text-neutral-200">
                          <span className="mr-2 font-mono text-xs text-neutral-500">{idx + 1}.</span>
                          {question}
                        </p>
                        {enrolled && !guestPreview && (
                          <button
                            type="button"
                            onClick={() => openAssistantWithQuestion(question)}
                            className="inline-flex shrink-0 items-center gap-1.5 self-start sm:self-center rounded-lg border border-white/15 bg-white/[0.05] px-2.5 py-1.5 text-[11px] font-medium text-neutral-200 hover:border-white/30 hover:bg-white/[0.1] hover:text-white transition-colors cursor-pointer"
                          >
                            <Sparkles className="h-3 w-3" />
                            <span>Discuss with AI Tutor</span>
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </section>
              )}
            </div>

            {/* Right-Side Tasks Quick Navigation Rail (Sticky on desktop, compact & small) */}
            {activePhase.tasks && activePhase.tasks.length > 0 && (() => {
              const phaseTasks = activePhase.tasks;
              const activePhaseTaskIds = phaseTasks.map((t) => t.id);
              const completedCountForPhase = phaseTasks.filter((t) =>
                isTaskCompleted(activePhase.id, t.id)
              ).length;

              return (
                <aside className="hidden xl:block w-64 shrink-0 sticky top-4">
                  <div className="rounded-xl border border-white/[0.08] bg-[#0A0A0E] p-3.5 shadow-md">
                    <div className="flex items-center justify-between pb-2.5 mb-2.5 border-b border-white/[0.08]">
                      <div className="flex items-center gap-2">
                        <Layers className="h-3.5 w-3.5 text-white" />
                        <span className="font-mono text-xs font-semibold uppercase tracking-wider text-white">
                          Phase Tasks
                        </span>
                      </div>
                      <span className="font-mono text-[10px] text-neutral-400 px-2 py-0.5 rounded bg-[#07070A] border border-white/10 font-medium">
                        {completedCountForPhase}/{phaseTasks.length}
                      </span>
                    </div>
                    <p className="text-[11px] text-neutral-400 mb-2 leading-relaxed">
                      Click a task to jump to it, or check it off:
                    </p>
                    <nav className="space-y-1 max-h-[calc(100vh-16rem)] overflow-y-auto pr-1">
                      {phaseTasks.map((task, ti) => {
                        const done = isTaskCompleted(activePhase.id, task.id);
                        const isFocused = currentActiveTaskId === task.id;
                        return (
                          <div
                            key={task.id}
                            className={`group/item flex items-start gap-2 rounded-lg p-1.5 transition-colors ${
                              isFocused ? "bg-white/[0.08]" : "hover:bg-white/[0.04]"
                            }`}
                          >
                            <button
                              type="button"
                              disabled={!enrolled}
                              aria-label={done ? `Mark "${task.title}" incomplete` : `Mark "${task.title}" complete`}
                              onClick={(e) => {
                                e.stopPropagation();
                                void toggleTrackedTask(activePhase.id, task.id, activePhaseTaskIds);
                              }}
                              className={`mt-0.5 flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded border transition-all ${
                                done
                                  ? "border-emerald-500 bg-emerald-500 text-black shadow-xs"
                                  : "border-white/20 bg-white/[0.04] text-transparent hover:border-white/40"
                              } ${!enrolled ? "cursor-not-allowed opacity-40" : "cursor-pointer"}`}
                              title={done ? "Mark incomplete" : "Mark complete"}
                            >
                              <Check className="h-2.5 w-2.5 stroke-[3]" />
                            </button>
                            <button
                              type="button"
                              onClick={() => jumpToTask(task.id)}
                              title="Jump to task in guide"
                              className="w-full text-left flex items-start gap-2 text-neutral-400 hover:text-white group/name cursor-pointer min-w-0"
                            >
                              <span className="shrink-0 font-mono text-[10px] font-bold text-neutral-500 group-hover/name:text-neutral-300">
                                {String(ti + 1).padStart(2, "0")}
                              </span>
                              <span
                                className={`text-xs line-clamp-2 leading-snug transition-colors ${
                                  done
                                    ? "text-neutral-500 line-through decoration-neutral-700"
                                    : "text-neutral-300 group-hover/name:text-white"
                                }`}
                              >
                                {task.title}
                              </span>
                            </button>
                          </div>
                        );
                      })}
                    </nav>
                  </div>
                </aside>
              );
            })()}
          </div>

            {notesOpen && enrolled && (
              <WorkspaceDialog title="My notes for this phase" onClose={handleCloseNotes}>
                <div className="mb-3 mt-1 flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs text-neutral-400">
                    Private to your account. Supports Markdown and stays saved if you reset checkboxes.
                  </p>
                  <div className="flex items-center gap-1 rounded-lg border border-white/10 bg-[#050507] p-0.5 text-[11px]">
                    <button
                      type="button"
                      onClick={() => setNoteMode("write")}
                      className={`rounded-md px-2.5 py-1 font-medium transition-colors cursor-pointer ${
                        noteMode === "write" ? "bg-white text-black font-semibold" : "text-neutral-400 hover:text-white"
                      }`}
                    >
                      Write
                    </button>
                    <button
                      type="button"
                      onClick={() => setNoteMode("preview")}
                      className={`rounded-md px-2.5 py-1 font-medium transition-colors cursor-pointer ${
                        noteMode === "preview" ? "bg-white text-black font-semibold" : "text-neutral-400 hover:text-white"
                      }`}
                    >
                      Preview
                    </button>
                  </div>
                </div>
                {noteLoading ? (
                  <p className="text-xs text-neutral-400">Loading note…</p>
                ) : noteMode === "preview" ? (
                  <div className="min-h-36 max-h-64 overflow-y-auto rounded-lg border border-white/10 bg-[#050507] p-3">
                    {note.trim() ? (
                      <MarkdownContent className="text-sm">{note}</MarkdownContent>
                    ) : (
                      <p className="text-xs text-neutral-500 italic">Nothing to preview yet.</p>
                    )}
                  </div>
                ) : (
                  <textarea
                    aria-label="Private phase notes"
                    maxLength={10000}
                    rows={6}
                    value={note}
                    onChange={(event) => { setNote(event.target.value); setNoteMessage(""); }}
                    className="w-full rounded-lg border border-white/10 bg-[#050507] p-3 text-sm text-neutral-200 outline-none focus:border-white/30"
                    placeholder="Save key ideas, code snippets, or questions in Markdown…"
                  />
                )}
                <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <p aria-live="polite" className="text-xs text-neutral-400">
                      {noteMessage || `${note.length}/10,000 characters`}
                    </p>
                    {note !== savedNote && (
                      <span className="text-[10px] font-medium text-amber-400">● Unsaved draft</span>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void exportAllNotes()}
                      disabled={exportingAllNotes}
                      className="inline-flex items-center gap-1 rounded-lg border border-white/15 px-2.5 py-1.5 text-xs text-neutral-300 hover:bg-white/[0.06] hover:text-white disabled:opacity-40 cursor-pointer"
                      title="Download saved notes across all phases as Markdown"
                    >
                      <Download className="h-3 w-3" />
                      {exportingAllNotes ? "Exporting…" : "Export All (.md)"}
                    </button>
                    {note.trim() && (
                      <button
                        type="button"
                        onClick={exportNoteMarkdown}
                        className="inline-flex items-center gap-1 rounded-lg border border-white/15 px-2.5 py-1.5 text-xs text-neutral-300 hover:bg-white/[0.06] hover:text-white cursor-pointer"
                        title="Download this phase note as Markdown"
                      >
                        <Download className="h-3 w-3" />
                        Export .md
                      </button>
                    )}
                    {(note || savedNote) && (
                      <button
                        type="button"
                        onClick={() => void clearNote()}
                        disabled={noteSaving || noteLoading}
                        className="inline-flex items-center gap-1 rounded-lg border border-red-900/50 px-2.5 py-1.5 text-xs text-red-300 hover:bg-red-950/30 disabled:opacity-30 cursor-pointer"
                        title="Delete note"
                      >
                        <Trash2 className="h-3 w-3" />
                        Clear note
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => void saveNote()}
                      disabled={noteSaving || noteLoading || note === savedNote}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-white px-3 py-1.5 text-xs font-semibold text-black hover:bg-neutral-200 disabled:opacity-50 cursor-pointer"
                    >
                      <Save className="h-3.5 w-3.5" />
                      {noteSaving ? "Saving…" : "Save note"}
                    </button>
                  </div>
                </div>
              </WorkspaceDialog>
            )}

            {issueOpen && enrolled && (
              <WorkspaceDialog title="Report a curriculum issue" onClose={() => setIssueOpen(false)}>
                <form onSubmit={(event) => void submitIssue(event)}>
                  <p className="mb-3 mt-1 text-xs text-neutral-400">Tell the team what needs fixing in this phase.</p>
                  <div className="grid items-start gap-3 sm:grid-cols-[180px_minmax(0,1fr)]">
                    <select
                      aria-label="Issue category"
                      value={issueCategory}
                      onChange={(event) => setIssueCategory(event.target.value as CurriculumIssueCategory)}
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
                      onChange={(event) => setIssueMessage(event.target.value)}
                      className="min-w-0 w-full rounded-lg border border-white/10 bg-[#050507] p-3 text-sm text-neutral-200 outline-none focus:border-white/30"
                      placeholder="Describe the problem (up to 2,000 characters)…"
                    />
                  </div>
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                    <p aria-live="polite" className="text-xs text-neutral-400">{issueFeedback}</p>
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
            )}
        </div>

        {/* Navigation footer */}
        <div className="flex h-12 shrink-0 items-center justify-between border-t border-white/[0.08] bg-[#0A0A0E] px-3 sm:px-4 md:px-6">
          <button
            onClick={() => goTo(activeIndex - 1)}
            disabled={activeIndex === 0}
            title="Previous phase ([)"
            className={`flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-all shadow-xs ${
              activeIndex === 0
                ? "cursor-not-allowed border-white/[0.04] bg-white/[0.01] text-neutral-600 opacity-40"
                : "cursor-pointer border-white/20 bg-white/[0.08] text-white hover:bg-white hover:text-black hover:border-white active:scale-95"
            }`}
          >
            <ChevronLeft className="h-3.5 w-3.5 stroke-[2.5]" />
            <span>Prev</span>
            <kbd className="hidden sm:inline rounded border border-white/15 bg-white/[0.05] px-1 py-0.2 font-mono text-[10px] opacity-70">[</kbd>
          </button>

          {/* Dot indicators */}
          <div className="flex max-w-[45vw] items-center gap-1.5 overflow-x-auto px-1">
            {project.phases.map((phase, i) => (
              <button
                key={phase.id}
                onClick={() => goTo(i)}
                className={`h-1.5 cursor-pointer rounded-full transition-all duration-200 ${
                  i === activeIndex
                    ? "w-4 bg-white"
                    : hydrated && isCompleted(phase.id)
                    ? "w-1.5 bg-emerald-400"
                    : "w-1.5 bg-white/20 hover:bg-white/40"
                }`}
                aria-label={`Go to phase ${i + 1}`}
              />
            ))}
          </div>

          <button
            onClick={() => goTo(activeIndex + 1)}
            disabled={activeIndex === totalPhases - 1}
            title="Next phase (])"
            className={`flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-all shadow-xs ${
              activeIndex === totalPhases - 1
                ? "cursor-not-allowed border-white/[0.04] bg-white/[0.01] text-neutral-600 opacity-40"
                : "cursor-pointer border-white/20 bg-white/[0.08] text-white hover:bg-white hover:text-black hover:border-white active:scale-95"
            }`}
          >
            <span>Next</span>
            <kbd className="hidden sm:inline rounded border border-white/15 bg-white/[0.05] px-1 py-0.2 font-mono text-[10px] opacity-70">]</kbd>
            <ChevronRight className="h-3.5 w-3.5 stroke-[2.5]" />
          </button>
        </div>
      </div>

      {assistantOpen && activePhase && !guestPreview && (
        <AssistantDrawer
          key={`${activePhase.id}-${assistantInitialDraft ?? "default"}`}
          project={project}
          phase={activePhase}
          tasks={activePhase.tasks ?? []}
          initialDraft={assistantInitialDraft}
          onClose={() => { setAssistantOpen(false); setAssistantInitialDraft(null); }}
        />
      )}

      {/* Mobile Phases Navigation Drawer */}
      {mobileDrawerOpen && (
        <div className="fixed inset-0 z-50 flex md:hidden" role="dialog" aria-modal="true" aria-label="Project phases navigation">
          {/* Backdrop */}
          <div
            className="fixed inset-0 bg-black/80 backdrop-blur-sm transition-opacity"
            onClick={() => setMobileDrawerOpen(false)}
          />
          {/* Slide-out drawer */}
          <div className="relative flex w-full max-w-xs flex-1 flex-col border-r border-white/[0.08] bg-[#0A0A0E] shadow-2xl">
            {/* Drawer Header */}
            <div className="flex items-center justify-between border-b border-white/[0.08] p-4">
              <div className="min-w-0 pr-2">
                <span className="font-mono text-[0.6875rem] font-semibold uppercase tracking-wider text-neutral-400">
                  {project.track}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setMobileDrawerOpen(false)}
                className="shrink-0 rounded-lg p-1.5 text-neutral-400 hover:bg-white/[0.06] hover:text-white"
                aria-label="Close phases menu"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Progress bar in drawer */}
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

            {/* Phase list in drawer */}
            <nav className="flex-1 space-y-1 overflow-y-auto p-3">
              {project.phases.map((phase, i) => (
                <PhaseSidebarItem
                  key={phase.id}
                  phase={phase}
                  index={i}
                  isActive={i === activeIndex}
                  isCompleted={hydrated && isCompleted(phase.id)}
                  completedTasksCount={completedTasks[phase.id]?.length ?? 0}
                  onClick={() => {
                    goTo(i);
                    setMobileDrawerOpen(false);
                  }}
                />
              ))}
            </nav>

            {/* Reset progress button if applicable */}
            {hydrated && completedCount > 0 && (
              <div className="shrink-0 border-t border-white/[0.08] p-3 px-4">
                <button
                  type="button"
                  onClick={async () => {
                    if (!window.confirm("Are you sure you want to reset your completed phase checkboxes for this project?")) return;
                    if (await clearProgress()) {
                      goTo(0);
                      setMobileDrawerOpen(false);
                    }
                  }}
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

      {guestPreview && tourStep !== null && (
        <div className="fixed bottom-4 right-4 z-[120] w-[min(24rem,calc(100vw-2rem))] rounded-2xl border border-white/15 bg-[#101016] p-5 shadow-2xl shadow-black/60" role="dialog" aria-labelledby="sample-tour-title" aria-describedby="sample-tour-body">
          <div className="mb-3 flex items-center justify-between">
            <span className="font-mono text-[10px] uppercase tracking-widest text-neutral-400">Workspace tour · {tourStep + 1}/{tourSteps.length}</span>
            <button type="button" onClick={() => finishTour()} className="text-xs text-neutral-400 hover:text-white">Skip</button>
          </div>
          <h2 id="sample-tour-title" className="text-base font-semibold text-white">{tourSteps[tourStep].title}</h2>
          <p id="sample-tour-body" className="mt-2 text-sm leading-relaxed text-neutral-300">{tourSteps[tourStep].body}</p>
          <div className="mt-5 flex items-center justify-between">
            <button type="button" onClick={() => setTourStep((step) => step === null || step === 0 ? 0 : step - 1)} disabled={tourStep === 0} className="text-xs text-neutral-400 hover:text-white disabled:cursor-not-allowed disabled:opacity-40">Back</button>
            {tourStep === tourSteps.length - 1 ? (
              <button type="button" onClick={() => finishTour(true)} className="rounded-lg bg-white px-3.5 py-2 text-xs font-semibold text-black hover:bg-neutral-200">Finish</button>
            ) : (
              <button type="button" onClick={() => setTourStep((step) => step === null ? 0 : step + 1)} className="rounded-lg bg-white px-3.5 py-2 text-xs font-semibold text-black hover:bg-neutral-200">Next</button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
