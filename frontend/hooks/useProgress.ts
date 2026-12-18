"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { useAuth } from "@/context/AuthContext";
import { api, type CompletedPhaseItem } from "@/lib/api";

interface ProgressState {
  ownerId: string | null;
  enrolled: boolean;
  currentPhaseIndex: number;
  completed: string[];
  verified: string[];
  completedTasks: Record<string, string[]>;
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
    verified: [],
    completedTasks: {},
    hydrated: false,
    loadError: null,
  });
  const phaseSaveQueue = useRef<Promise<unknown>>(Promise.resolve());
  const taskSaveQueue = useRef<Promise<boolean>>(Promise.resolve(false));
  const requestVersion = useRef(0);
  const phaseToggleInFlight = useRef(false);
  const prefetchedProgressRef = useRef<{
    slug: string;
    userId: string;
    promise: Promise<Awaited<ReturnType<typeof api.getProgress>>>;
  } | null>(null);

  // When authenticated and enabled in workspace, prefetch progress cleanly for that user.
  useEffect(() => {
    if (!optimisticFetch || !enabled || guestPreview || !user?.id) {
      prefetchedProgressRef.current = null;
      return;
    }
    const promise = api.getProgress(projectSlug);
    promise.catch(() => undefined);
    prefetchedProgressRef.current = { slug: projectSlug, userId: user.id, promise };
  }, [optimisticFetch, enabled, guestPreview, projectSlug, user?.id]);

  const fetchDbProgress = useCallback(async () => {
    if (!user || !enabled || guestPreview) return;
    const ownerId = user.id || null;
    const requestId = ++requestVersion.current;

    try {
      const prefetched =
        prefetchedProgressRef.current?.slug === projectSlug &&
        prefetchedProgressRef.current?.userId === user.id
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
        verified: data.completedPhases.filter((p) => p.verified).map((p) => p.phaseId),
        completedTasks: data.completedTasks || {},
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
        verified: [],
        completedTasks: {},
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
          verified: [],
          completedTasks: snapshot.completedTasks,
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
          const nextVerifiedPhases = res.completedPhases.filter((p) => p.verified).map((p) => p.phaseId);
          setState((prev) => ({
            ...prev,
            currentPhaseIndex: res.currentPhaseIndex ?? prev.currentPhaseIndex,
            completed: nextCompletedPhases,
            verified: nextVerifiedPhases,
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
                verified: fresh.completedPhases.filter((p) => p.verified).map((p) => p.phaseId),
                completedTasks: fresh.completedTasks || {},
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
      const runToggle = async (): Promise<boolean> => {
        let nextCompleting = false;
        let previousTasksSnapshot: string[] = [];
        let previousCompletedSnapshot: string[] = [];

        setState((prev) => {
          const currentTasks = prev.completedTasks[phaseId] || [];
          previousTasksSnapshot = currentTasks;
          previousCompletedSnapshot = prev.completed;
          nextCompleting = !currentTasks.includes(taskId);
          const updatedTasks = nextCompleting
            ? [...currentTasks, taskId]
            : currentTasks.filter((id) => id !== taskId);

          const allDone =
            nextCompleting &&
            allPhaseTaskIds &&
            allPhaseTaskIds.length > 0 &&
            allPhaseTaskIds.every((id) => updatedTasks.includes(id));

          const nextCompletedPhases = allDone
            ? (prev.completed.includes(phaseId) ? prev.completed : [...prev.completed, phaseId])
            : (!nextCompleting ? prev.completed.filter((id) => id !== phaseId) : prev.completed);

          const nextCompletedTasks = { ...prev.completedTasks, [phaseId]: updatedTasks };
          if (guestPreview) {
            writeGuestProgress(projectSlug, {
              currentPhaseIndex: prev.currentPhaseIndex,
              completed: nextCompletedPhases,
              completedTasks: nextCompletedTasks,
            });
          }

          return {
            ...prev,
            completed: nextCompletedPhases,
            completedTasks: nextCompletedTasks,
          };
        });

        if (guestPreview) {
          return true;
        }

        try {
          const res = await api.toggleTaskProgress(projectSlug, phaseId, taskId, nextCompleting);
          setState((prev) => ({
            ...prev,
            completed:
              res.phaseCompleted && !prev.completed.includes(phaseId)
                ? [...prev.completed, phaseId]
                : !res.completed
                ? prev.completed.filter((id) => id !== phaseId)
                : prev.completed,
            completedTasks: {
              ...prev.completedTasks,
              [phaseId]: res.completedTasks,
            },
          }));
          return true;
        } catch (err) {
          console.error("Failed to toggle task progress:", err);
          setState((prev) => ({
            ...prev,
            completed: previousCompletedSnapshot,
            completedTasks: {
              ...prev.completedTasks,
              [phaseId]: previousTasksSnapshot,
            },
          }));
          return false;
        }
      };

      const queued = taskSaveQueue.current.catch(() => false).then(runToggle);
      taskSaveQueue.current = queued;
      return queued;
    },
    [user, projectSlug, guestPreview]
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
      setState((prev) => ({ ...prev, currentPhaseIndex: 0, completed: [], verified: [], completedTasks: {} }));
      writeGuestProgress(projectSlug, { currentPhaseIndex: 0, completed: [], completedTasks: {} });
      return true;
    }
    const hasTasks = Object.values(state.completedTasks).some((ids) => ids.length > 0);
    if (!user || (state.completed.length === 0 && !hasTasks && state.currentPhaseIndex === 0)) {
      return false;
    }
    try {
      await api.clearProgress(projectSlug);
      await fetchDbProgress();
      return true;
    } catch (err) {
      console.error("Failed to reset progress in DB:", err);
      return false;
    }
  }, [user, state.completed.length, state.completedTasks, state.currentPhaseIndex, projectSlug, fetchDbProgress, guestPreview]);

  const applyServerProgress = useCallback(
    (payload: {
      currentPhaseIndex?: number;
      completedPhases?: CompletedPhaseItem[];
      completedTasks?: Record<string, string[]>;
    }) => {
      if (!Array.isArray(payload.completedPhases)) return;
      const nextCompleted = payload.completedPhases.map((p) => p.phaseId);
      const nextVerified = payload.completedPhases.filter((p) => p.verified).map((p) => p.phaseId);
      setState((prev) => ({
        ...prev,
        currentPhaseIndex: payload.currentPhaseIndex ?? prev.currentPhaseIndex,
        completed: nextCompleted,
        verified: nextVerified,
        completedTasks: payload.completedTasks ?? prev.completedTasks,
      }));
    },
    []
  );

  const belongsToCurrentUser = guestPreview
    ? state.ownerId === "guest"
    : state.ownerId === (user?.id ?? null);
  const verifiedSet = belongsToCurrentUser ? state.verified : [];
  return {
    enrolled: belongsToCurrentUser && state.enrolled,
    currentPhaseIndex: belongsToCurrentUser ? state.currentPhaseIndex : 0,
    completed: belongsToCurrentUser ? state.completed : [],
    verifiedPhases: verifiedSet,
    completedTasks: belongsToCurrentUser ? state.completedTasks : {},
    hydrated: enabled && (guestPreview
      ? belongsToCurrentUser && state.hydrated
      : (!authLoading && !user) || (belongsToCurrentUser && state.hydrated)),
    guestPreview,
    loadError: belongsToCurrentUser ? state.loadError : null,
    togglePhase,
    toggleTask,
    isTaskCompleted,
    setActivePhase,
    isCompleted,
    isVerified: useCallback((phaseId: string) => verifiedSet.includes(phaseId), [verifiedSet]),
    applyServerProgress,
    clearProgress,
    refreshProgress: fetchDbProgress,
  };
}

export type ProgressController = ReturnType<typeof useProgress>;
