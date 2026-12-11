"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { useAuth } from "@/context/AuthContext";
import { api } from "@/lib/api";

interface ProgressState {
  ownerId: string | null;
  enrolled: boolean;
  currentPhaseIndex: number;
  completed: string[];
  completedTasks: Record<string, string[]>;
  isVerified: boolean;
  verifiedAt: string | null;
  certificateId: string | null;
  githubRepoUrl: string | null;
  liveDemoUrl: string | null;
  hydrated: boolean;
  loadError: string | null;
}

interface GuestProgressSnapshot {
  currentPhaseIndex: number;
  completed: string[];
  completedTasks: Record<string, string[]>;
}

function guestProgressKey(projectSlug: string) {
  return `buildscape:guest-progress:v1:${projectSlug}`;
}

function readGuestProgress(projectSlug: string): GuestProgressSnapshot {
  const initial = { currentPhaseIndex: 0, completed: [], completedTasks: {} };
  try {
    const stored = localStorage.getItem(guestProgressKey(projectSlug));
    if (!stored) return initial;
    const value = JSON.parse(stored) as Partial<GuestProgressSnapshot>;
    const completedTasks = value.completedTasks && typeof value.completedTasks === "object"
      ? Object.fromEntries(Object.entries(value.completedTasks).filter(([, ids]) => Array.isArray(ids)).map(([id, ids]) => [id, (ids as unknown[]).filter((taskId): taskId is string => typeof taskId === "string")]))
      : {};
    return {
      currentPhaseIndex: Number.isInteger(value.currentPhaseIndex) && Number(value.currentPhaseIndex) >= 0 ? Number(value.currentPhaseIndex) : 0,
      completed: Array.isArray(value.completed) ? value.completed.filter((id): id is string => typeof id === "string") : [],
      completedTasks,
    };
  } catch {
    return initial;
  }
}

function writeGuestProgress(projectSlug: string, value: GuestProgressSnapshot) {
  try {
    localStorage.setItem(guestProgressKey(projectSlug), JSON.stringify(value));
  } catch {
    // Guest progress is a convenience. Keep the workspace usable if storage is disabled or full.
  }
}

export function useProgress(
  projectSlug: string,
  enabled = true,
  guestPreview = false,
  optimisticFetch = false
) {
  const { user, isLoading: authLoading } = useAuth();

  const [state, setState] = useState<ProgressState>({
    ownerId: null,
    enrolled: false,
    currentPhaseIndex: 0,
    completed: [],
    completedTasks: {},
    isVerified: false,
    verifiedAt: null,
    certificateId: null,
    githubRepoUrl: null,
    liveDemoUrl: null,
    hydrated: false,
    loadError: null,
  });
  const phaseSaveQueue = useRef<Promise<unknown>>(Promise.resolve());
  const requestVersion = useRef(0);
  const phaseToggleInFlight = useRef(false);
  const prefetchedProgressRef = useRef<{
    slug: string;
    promise: Promise<Awaited<ReturnType<typeof api.getProgress>>>;
  } | null>(null);

  // When enabled in workspace, start fetching progress in parallel with getMe() using the httpOnly cookie.
  useEffect(() => {
    if (!optimisticFetch || !enabled || guestPreview) {
      prefetchedProgressRef.current = null;
      return;
    }
    const promise = api.getProgress(projectSlug);
    // Attach no-op catch so an unauthenticated 401 never triggers an unhandled rejection warning.
    promise.catch(() => undefined);
    prefetchedProgressRef.current = { slug: projectSlug, promise };
  }, [optimisticFetch, enabled, guestPreview, projectSlug]);

  const fetchDbProgress = useCallback(async () => {
    if (!user || !enabled || guestPreview) return;
    const ownerId = user.id || null;
    const requestId = ++requestVersion.current;

    try {
      const prefetched =
        prefetchedProgressRef.current?.slug === projectSlug
          ? prefetchedProgressRef.current.promise
          : null;
      prefetchedProgressRef.current = null;

      const data = await (prefetched ?? api.getProgress(projectSlug));
      if (requestId !== requestVersion.current) return;
      setState({
        ownerId,
        enrolled: data.enrolled,
        currentPhaseIndex: data.currentPhaseIndex,
        completed: data.completedPhases.map((p) => p.phaseId),
        completedTasks: data.completedTasks || {},
        isVerified: Boolean(data.isVerified),
        verifiedAt: data.verifiedAt || null,
        certificateId: data.certificateId || null,
        githubRepoUrl: data.githubRepoUrl || null,
        liveDemoUrl: data.liveDemoUrl || null,
        hydrated: true,
        loadError: null,
      });
    } catch (error) {
      if (requestId !== requestVersion.current) return;
      setState({
        ownerId,
        enrolled: false,
        currentPhaseIndex: 0,
        completed: [],
        completedTasks: {},
        isVerified: false,
        verifiedAt: null,
        certificateId: null,
        githubRepoUrl: null,
        liveDemoUrl: null,
        hydrated: true,
        loadError: error instanceof Error ? error.message : "Could not load enrollment status.",
      });
    }
  }, [projectSlug, user, enabled, guestPreview]);

  useEffect(() => {
    if (authLoading || !enabled) return;
    if (guestPreview) {
      const snapshot = readGuestProgress(projectSlug);
      let cancelled = false;
      queueMicrotask(() => {
        if (cancelled) return;
        setState({
          ownerId: "guest",
          enrolled: true,
          currentPhaseIndex: snapshot.currentPhaseIndex,
          completed: snapshot.completed,
          completedTasks: snapshot.completedTasks,
          isVerified: false,
          verifiedAt: null,
          certificateId: null,
          githubRepoUrl: null,
          liveDemoUrl: null,
          hydrated: true,
          loadError: null,
        });
      });
      return () => { cancelled = true; };
    }
    // Refresh after authentication changes; state updates follow the network response.
    void fetchDbProgress();
  }, [authLoading, fetchDbProgress, enabled, guestPreview, projectSlug]);

  const togglePhase = useCallback(
    async (phaseId: string, phaseTaskIds?: string[]) => {
      if ((!user && !guestPreview) || phaseToggleInFlight.current) return false;
      phaseToggleInFlight.current = true;
      const requestId = ++requestVersion.current;

      const isNowCompleting = !state.completed.includes(phaseId);

      // Optimistic update
      const previousCompleted = state.completed;
      const previousTasks = state.completedTasks[phaseId] || [];
      const updated = isNowCompleting
        ? [...previousCompleted, phaseId]
        : previousCompleted.filter((id) => id !== phaseId);

      setState((prev) => ({
        ...prev,
        completed: updated,
        completedTasks: isNowCompleting && phaseTaskIds && phaseTaskIds.length > 0
          ? {
              ...prev.completedTasks,
              [phaseId]: Array.from(new Set([...(prev.completedTasks[phaseId] || []), ...phaseTaskIds])),
            }
          : prev.completedTasks,
      }));

      if (guestPreview) {
        const nextTasks = isNowCompleting && phaseTaskIds?.length
          ? { ...state.completedTasks, [phaseId]: Array.from(new Set([...(state.completedTasks[phaseId] || []), ...phaseTaskIds])) }
          : state.completedTasks;
        writeGuestProgress(projectSlug, {
          currentPhaseIndex: state.currentPhaseIndex,
          completed: updated,
          completedTasks: nextTasks,
        });
        phaseToggleInFlight.current = false;
        return true;
      }

      try {
        const res = isNowCompleting
          ? await api.completePhase(projectSlug, phaseId)
          : await api.uncompletePhase(projectSlug, phaseId);

        if (requestId === requestVersion.current && Array.isArray(res.completedPhases)) {
          const nextCompletedPhases = res.completedPhases.map((p) => p.phaseId);
          setState((prev) => ({
            ...prev,
            currentPhaseIndex: res.currentPhaseIndex ?? prev.currentPhaseIndex,
            completed: nextCompletedPhases,
            completedTasks: res.completedTasks ?? prev.completedTasks,
          }));
        } else {
          try {
            const fresh = await api.getProgress(projectSlug);
            if (requestId === requestVersion.current) {
              setState({
                ownerId: user?.id || null,
                enrolled: fresh.enrolled,
                currentPhaseIndex: fresh.currentPhaseIndex,
                completed: fresh.completedPhases.map((p) => p.phaseId),
                completedTasks: fresh.completedTasks || {},
                isVerified: Boolean(fresh.isVerified),
                verifiedAt: fresh.verifiedAt || null,
                certificateId: fresh.certificateId || null,
                githubRepoUrl: fresh.githubRepoUrl || null,
                liveDemoUrl: fresh.liveDemoUrl || null,
                hydrated: true,
                loadError: null,
              });
            }
          } catch (refreshError) {
            console.error("Phase progress was saved, but the follow-up refresh failed:", refreshError);
          }
        }
        return true;
      } catch (err) {
        console.error("Failed to update phase progress in DB:", err);
        // Rollback on failure
        if (requestId === requestVersion.current) {
          setState((prev) => ({
            ...prev,
            completed: previousCompleted,
            completedTasks: {
              ...prev.completedTasks,
              [phaseId]: previousTasks,
            },
          }));
        }
        return false;
      } finally {
        phaseToggleInFlight.current = false;
      }
    },
    [state.completed, state.completedTasks, state.currentPhaseIndex, user, projectSlug, guestPreview]
  );

  const isCompleted = useCallback(
    (phaseId: string) => state.completed.includes(phaseId),
    [state.completed]
  );

  const isTaskCompleted = useCallback(
    (phaseId: string, taskId: string) => {
      const tasks = state.completedTasks[phaseId];
      return Array.isArray(tasks) && tasks.includes(taskId);
    },
    [state.completedTasks]
  );

  const toggleTask = useCallback(
    async (phaseId: string, taskId: string, allPhaseTaskIds?: string[]) => {
      if (!user && !guestPreview) return false;
      const currentTasks = state.completedTasks[phaseId] || [];
      const isNowCompleting = !currentTasks.includes(taskId);

      // Optimistic update
      const updatedTasks = isNowCompleting
        ? [...currentTasks, taskId]
        : currentTasks.filter((id) => id !== taskId);

      const allTasksNowCompleted =
        isNowCompleting &&
        allPhaseTaskIds &&
        allPhaseTaskIds.length > 0 &&
        allPhaseTaskIds.every((id) => updatedTasks.includes(id));

      const shouldAutoMarkPhase = allTasksNowCompleted && !state.completed.includes(phaseId);
      const previousCompleted = state.completed;

      setState((prev) => ({
        ...prev,
        completed: shouldAutoMarkPhase ? [...prev.completed, phaseId] : prev.completed,
        completedTasks: {
          ...prev.completedTasks,
          [phaseId]: updatedTasks,
        },
      }));

      if (guestPreview) {
        writeGuestProgress(projectSlug, {
          currentPhaseIndex: state.currentPhaseIndex,
          completed: shouldAutoMarkPhase ? [...previousCompleted, phaseId] : previousCompleted,
          completedTasks: { ...state.completedTasks, [phaseId]: updatedTasks },
        });
        return true;
      }

      try {
        const res = await api.toggleTaskProgress(projectSlug, phaseId, taskId, isNowCompleting);
        setState((prev) => ({
          ...prev,
          completed:
            res.phaseCompleted && !prev.completed.includes(phaseId)
              ? [...prev.completed, phaseId]
              : prev.completed,
          completedTasks: {
            ...prev.completedTasks,
            [phaseId]: res.completedTasks,
          },
        }));
        return true;
      } catch (err) {
        console.error("Failed to toggle task progress:", err);
        // Rollback
        setState((prev) => ({
          ...prev,
          completed: previousCompleted,
          completedTasks: {
            ...prev.completedTasks,
            [phaseId]: currentTasks,
          },
        }));
        return false;
      }
    },
    [state.completed, state.completedTasks, state.currentPhaseIndex, user, projectSlug, guestPreview]
  );

  const setVerificationSuccess = useCallback(
    (data: { isVerified: boolean; certificateId: string; verifiedAt: string; githubRepoUrl: string; liveDemoUrl?: string }) => {
      setState((prev) => ({
        ...prev,
        isVerified: data.isVerified,
        certificateId: data.certificateId,
        verifiedAt: data.verifiedAt,
        githubRepoUrl: data.githubRepoUrl,
        liveDemoUrl: data.liveDemoUrl || null,
      }));
    },
    []
  );

  const setActivePhase = useCallback((phaseId: string, index: number) => {
    if (!user && !guestPreview) return;
    setState((prev) => ({ ...prev, currentPhaseIndex: index }));
    if (guestPreview) {
      writeGuestProgress(projectSlug, {
        currentPhaseIndex: index,
        completed: state.completed,
        completedTasks: state.completedTasks,
      });
      return;
    }
    // Serialize writes so a slower earlier click cannot overwrite the latest selection.
    phaseSaveQueue.current = phaseSaveQueue.current
      .catch(() => undefined)
      .then(() => api.setActivePhase(projectSlug, phaseId))
      .catch((err) => {
        console.error("Failed to save active phase:", err);
        void fetchDbProgress();
      });
  }, [user, projectSlug, fetchDbProgress, guestPreview, state.completed, state.completedTasks]);

  const clearProgress = useCallback(async () => {
    if (guestPreview) {
      setState((prev) => ({ ...prev, currentPhaseIndex: 0, completed: [], completedTasks: {} }));
      writeGuestProgress(projectSlug, { currentPhaseIndex: 0, completed: [], completedTasks: {} });
      return true;
    }
    if (!user || state.completed.length === 0) return false;
    try {
      await api.clearProgress(projectSlug);
      await fetchDbProgress();
      return true;
    } catch (err) {
      console.error("Failed to reset progress in DB:", err);
      return false;
    }
  }, [user, state.completed, projectSlug, fetchDbProgress, guestPreview]);

  const belongsToCurrentUser = guestPreview
    ? state.ownerId === "guest"
    : state.ownerId === (user?.id ?? null);
  return {
    enrolled: belongsToCurrentUser && state.enrolled,
    currentPhaseIndex: belongsToCurrentUser ? state.currentPhaseIndex : 0,
    completed: belongsToCurrentUser ? state.completed : [],
    completedTasks: belongsToCurrentUser ? state.completedTasks : {},
    isVerified: belongsToCurrentUser && state.isVerified,
    verifiedAt: belongsToCurrentUser ? state.verifiedAt : null,
    certificateId: belongsToCurrentUser ? state.certificateId : null,
    githubRepoUrl: belongsToCurrentUser ? state.githubRepoUrl : null,
    liveDemoUrl: belongsToCurrentUser ? state.liveDemoUrl : null,
    hydrated: enabled && (guestPreview
      ? belongsToCurrentUser && state.hydrated
      : (!authLoading && !user) || (belongsToCurrentUser && state.hydrated)),
    guestPreview,
    loadError: belongsToCurrentUser ? state.loadError : null,
    togglePhase,
    toggleTask,
    isTaskCompleted,
    setVerificationSuccess,
    setActivePhase,
    isCompleted,
    clearProgress,
    refreshProgress: fetchDbProgress,
  };
}

export type ProgressController = ReturnType<typeof useProgress>;
