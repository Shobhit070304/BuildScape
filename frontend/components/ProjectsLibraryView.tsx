"use client";

import { useState, useMemo, useEffect, useCallback, useRef } from "react";
import Link from "next/link";
import {
  Search,
  X,
  Layers,
  AlertTriangle,
  RefreshCw,
  Loader2,
  ArrowRight,
  Bookmark,
} from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { ProjectCard } from "@/components/ProjectCard";
import { TrackSidebarRail } from "@/components/TrackSidebarRail";
import { mapApiProject } from "@/lib/projects";
import { api, type EnrolledProjectItem } from "@/lib/api";
import type { Project } from "@/lib/projects";
import { useAuth } from "@/context/AuthContext";
import { TechIcon } from "@/components/TechBadge";
import { isProjectInTrack } from "@/lib/tracks";

// Strictly 3 Levels: Beginner, Intermediate, Advanced
const LEVEL_OPTIONS = ["Beginner", "Intermediate", "Advanced"] as const;

// Our real platform tracks
const CORE_TRACKS = [
  "Golang",
  "TypeScript",
  "Python",
  "Spring Boot",
  "Rust",
  "React",
];

interface ProjectsLibraryViewProps {
  initialProjects?: Project[];
}

export function ProjectsLibraryView({ initialProjects = [] }: ProjectsLibraryViewProps) {
  const { user, savedProjects } = useAuth();
  const hasInitial = initialProjects.length > 0;
  const [projects, setProjects] = useState<Project[]>(initialProjects);
  const [enrollments, setEnrollments] = useState<EnrolledProjectItem[]>([]);
  const [isLoading, setIsLoading] = useState(!hasInitial);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [selectedTrack, setSelectedTrack] = useState<string | null>(null);
  const [selectedLevel, setSelectedLevel] = useState<string | null>(null);
  const [showSavedOnly, setShowSavedOnly] = useState(false);

  const loadProjects = useCallback(() => {
    setIsLoading(true);
    setLoadError(null);
    api
      .getProjects()
      .then((data) => {
        if (data?.projects && data.projects.length > 0) {
          setProjects(data.projects.map(mapApiProject));
        } else {
          setProjects([]);
          setLoadError("No projects currently available in the curriculum database.");
        }
      })
      .catch((err) => {
        setProjects([]);
        setLoadError(err.message ?? "Database connection failed. Please ensure backend is running.");
      })
      .finally(() => {
        setIsLoading(false);
      });
  }, []);

  useEffect(() => {
    if (!hasInitial) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      loadProjects();
    }
  }, [hasInitial, loadProjects]);

  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        searchInputRef.current?.focus();
        searchInputRef.current?.select();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  useEffect(() => {
    if (!user) {
      queueMicrotask(() => setEnrollments([]));
      return;
    }
    let cancelled = false;
    api
      .getEnrolledProjects()
      .then((res) => {
        if (!cancelled) setEnrollments(res.enrollments || []);
      })
      .catch(() => {
        if (!cancelled) setEnrollments([]);
      });
    return () => {
      cancelled = true;
    };
  }, [user]);

  // Combine core tracks with any unique tracks in project database
  const availableTracks = useMemo(() => {
    const fromProjects = Array.from(new Set(projects.map((p) => p.track)));
    return Array.from(new Set([...CORE_TRACKS, ...fromProjects])).filter(Boolean);
  }, [projects]);

  // Working on projects: prioritize active incomplete builds, then fallback to recent
  const { primaryResume, secondaryWorkingList, hasActiveBuilds } = useMemo(() => {
    if (enrollments.length === 0) {
      return { primaryResume: null, secondaryWorkingList: [], hasActiveBuilds: false };
    }

    const toCard = (item: EnrolledProjectItem) => {
      const totalPhases = item.totalPhases || 1;
      const pct = Math.min(100, Math.round((item.completedCount / totalPhases) * 100));
      const lastDate = item.updatedAt ?? item.enrolledAt;
      return {
        slug: item.project.slug,
        title: item.project.title,
        track: item.project.track,
        difficulty: item.project.difficulty,
        currentPhaseNumber: Math.min(item.currentPhaseIndex + 1, totalPhases),
        currentPhaseTitle: item.currentPhaseTitle,
        completedCount: item.completedCount,
        totalPhases,
        pct,
        isComplete: Boolean(item.completedAt) || item.completedCount >= totalPhases,
        startedText: lastDate
          ? new Date(lastDate).toLocaleDateString(undefined, {
              month: "short",
              day: "numeric",
            })
          : "recently",
      };
    };

    const incomplete = enrollments.filter(
      (item) => !item.completedAt && item.completedCount < (item.totalPhases || 1)
    );
    const source = incomplete.length > 0 ? incomplete : enrollments;
    const mapped = source.slice(0, 3).map(toCard);

    return {
      primaryResume: mapped[0] ?? null,
      secondaryWorkingList: mapped.slice(1),
      hasActiveBuilds: incomplete.length > 0,
    };
  }, [enrollments]);

  const filtered = useMemo(() => {
    return projects.filter((p: Project) => {
      const q = search.toLowerCase();
      const matchSearch =
        !q ||
        p.title.toLowerCase().includes(q) ||
        p.tagline.toLowerCase().includes(q) ||
        p.track.toLowerCase().includes(q) ||
        p.techStack.some((t) => t.toLowerCase().includes(q));

      const matchTrack =
        !selectedTrack ||
        isProjectInTrack(p.track, selectedTrack) ||
        p.track.toLowerCase() === selectedTrack.toLowerCase();

      const matchLevel =
        !selectedLevel || p.difficulty.toLowerCase() === selectedLevel.toLowerCase();

      const matchSaved = !showSavedOnly || savedProjects.includes(p.slug);

      return matchSearch && matchTrack && matchLevel && matchSaved;
    });
  }, [projects, search, selectedTrack, selectedLevel, showSavedOnly, savedProjects]);

  return (
    <>
      <Navbar />
      <main className="w-full bg-bg min-h-screen text-white pb-24 relative overflow-hidden">
        {/* Full-Height Track Slider Rail */}
        <TrackSidebarRail
          selectedTrack={selectedTrack}
          onSelectTrack={(track) => {
            setShowSavedOnly(false);
            setSelectedTrack(track);
          }}
        />

        {/* Rich Ambient Atmospheric Lighting (pure radial gradients, no heavy CSS blur filters) */}
        <div
          className="pointer-events-none absolute left-1/2 top-0 h-125 w-full max-w-7xl -translate-x-1/2 bg-[radial-gradient(ellipse_80%_60%_at_50%_-15%,rgba(99,102,241,0.14),rgba(168,85,247,0.06)_40%,transparent_75%)]"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute right-[-5%] top-[20%] h-125 w-125 rounded-full bg-[radial-gradient(circle,rgba(6,182,212,0.06)_0%,transparent_70%)]"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute left-[-5%] top-[50%] h-137.5 w-137.5 rounded-full bg-[radial-gradient(circle,rgba(99,102,241,0.06)_0%,transparent_70%)]"
          aria-hidden="true"
        />

        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 xl:pl-24 pt-12 sm:pt-16 lg:pt-20 relative">
          {/* ───────────────── 1. NOW WORKING ON SECTION (TOP) ───────────────── */}
          {primaryResume && (
            <section className="mb-8">
              <div className="flex items-center justify-between mb-3.5">
                <div>
                  <span className="text-[10px] sm:text-[11px] font-mono font-semibold uppercase tracking-widest text-indigo-400">
                    {hasActiveBuilds ? "WHERE YOU LEFT OFF" : "RECENTLY COMPLETED"}
                  </span>
                  <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-white mt-0.5">
                    {hasActiveBuilds ? "Pick up where you left off." : "Revisit your recent builds."}
                  </h2>
                </div>
                <span className="font-mono text-xs text-neutral-400">
                  {secondaryWorkingList.length + 1} active
                </span>
              </div>

              <div className="space-y-2.5">
                <Link
                  href={`/projects/${primaryResume.slug}/workspace`}
                  className="group block rounded-2xl border border-indigo-500/25 bg-[#0A0A0E] p-4 sm:p-5 transition-all hover:border-indigo-400/50 hover:bg-surface-card shadow-sm"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex items-start gap-3.5 min-w-0">
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-surface-card text-white shadow-sm">
                        <TechIcon name={primaryResume.track} className="h-5 w-5 shrink-0" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="font-sans font-bold text-base text-white group-hover:text-neutral-100 truncate">
                            {primaryResume.title}
                          </h3>
                          <span className="rounded border border-white/10 bg-white/[0.04] px-1.5 py-0.5 font-mono text-[10px] text-neutral-300">
                            {primaryResume.difficulty}
                          </span>
                        </div>
                        <p className="font-mono text-xs text-indigo-300 mt-1 truncate">
                          Phase {primaryResume.currentPhaseNumber} of {primaryResume.totalPhases}
                          {primaryResume.currentPhaseTitle ? `: ${primaryResume.currentPhaseTitle}` : ""}
                        </p>
                        <div className="mt-2.5 flex items-center gap-3">
                          <div className="h-1.5 w-36 sm:w-48 overflow-hidden rounded-full bg-white/[0.07]">
                            <div
                              className="h-full rounded-full bg-indigo-400 transition-all"
                              style={{ width: `${primaryResume.pct}%` }}
                            />
                          </div>
                          <span className="font-mono text-[11px] text-neutral-400">
                            {primaryResume.completedCount}/{primaryResume.totalPhases} phases ({primaryResume.pct}%)
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="inline-flex shrink-0 items-center gap-2 self-start sm:self-center rounded-xl bg-white px-4 py-2 text-xs font-bold text-black transition-all group-hover:bg-neutral-200">
                      <span>
                        {primaryResume.isComplete
                          ? "Review Build"
                          : `Continue Phase ${primaryResume.currentPhaseNumber}`}
                      </span>
                      <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                    </div>
                  </div>
                </Link>

                {secondaryWorkingList.map((item) => (
                  <Link
                    key={item.slug}
                    href={`/projects/${item.slug}/workspace`}
                    className="group flex items-center justify-between rounded-xl border border-white/8 bg-[#0A0A0E] p-3.5 sm:p-4 transition-all hover:border-white/20 hover:bg-surface-card shadow-sm"
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-surface-card text-white shadow-sm">
                        <TechIcon name={item.track} className="h-5 w-5 shrink-0" />
                      </div>
                      <div className="min-w-0">
                        <h3 className="font-sans font-bold text-sm text-white group-hover:text-neutral-100 truncate">
                          {item.title}
                        </h3>
                        <p className="font-mono text-[11px] text-neutral-400 mt-0.5 truncate">
                          {item.track} · Phase {item.currentPhaseNumber}/{item.totalPhases}
                          {item.currentPhaseTitle ? ` (${item.currentPhaseTitle})` : ""} · {item.pct}%
                        </p>
                      </div>
                    </div>

                    <ArrowRight className="h-4 w-4 text-neutral-500 transition-transform group-hover:translate-x-1 group-hover:text-white shrink-0 ml-3" />
                  </Link>
                ))}
              </div>
            </section>
          )}

          {/* ───────────────── 2. FILTERS (STACK & LEVEL ON TOP) ───────────────── */}
          <div className="mb-8 space-y-3.5">
            {/* TRACK ROW (Boxless, Sleek Pills) */}
            <div className="flex items-center gap-3 flex-wrap">
              <span className="text-[11px] font-mono tracking-widest text-neutral-400 uppercase font-semibold w-14 shrink-0">
                TRACK
              </span>
              <div className="flex flex-wrap items-center gap-1.5 flex-1">
                <button
                  type="button"
                  aria-pressed={selectedTrack === null && !showSavedOnly}
                  onClick={() => {
                    setSelectedTrack(null);
                  }}
                  className={`rounded-full px-3 py-1 text-xs font-semibold cursor-pointer transition-all ${
                    selectedTrack === null && !showSavedOnly
                      ? "bg-white text-black shadow-xs font-bold"
                      : "text-neutral-400 hover:text-white hover:bg-white/4"
                  }`}
                >
                  All
                </button>

                {availableTracks.map((track) => {
                  const isSelected = selectedTrack === track && !showSavedOnly;
                  return (
                    <button
                      type="button"
                      key={track}
                      aria-pressed={isSelected}
                      onClick={() => {
                        setSelectedTrack(isSelected ? null : track);
                      }}
                      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold cursor-pointer transition-all ${
                        isSelected
                          ? "bg-white text-black shadow-xs font-bold"
                          : "text-neutral-400 hover:text-white hover:bg-white/4"
                      }`}
                    >
                      <TechIcon name={track} className="h-3.5 w-3.5 shrink-0" />
                      <span>{track}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* LEVEL ROW (Strictly 3 Levels: Beginner, Intermediate, Advanced - Boxless) */}
            <div className="flex items-center gap-3 flex-wrap">
              <span className="text-[11px] font-mono tracking-widest text-neutral-400 uppercase font-semibold w-14 shrink-0">
                LEVEL
              </span>
              <div className="flex flex-wrap items-center gap-1.5 flex-1">
                <button
                  type="button"
                  aria-pressed={selectedLevel === null}
                  onClick={() => setSelectedLevel(null)}
                  className={`rounded-full px-3 py-1 text-xs font-semibold cursor-pointer transition-all ${
                    selectedLevel === null
                      ? "bg-white text-black shadow-xs font-bold"
                      : "text-neutral-400 hover:text-white hover:bg-white/4"
                  }`}
                >
                  All
                </button>
                {LEVEL_OPTIONS.map((lvl) => {
                  const isSelected = selectedLevel === lvl;
                  return (
                    <button
                      type="button"
                      key={lvl}
                      aria-pressed={isSelected}
                      onClick={() => setSelectedLevel(isSelected ? null : lvl)}
                      className={`rounded-full px-3 py-1 text-xs font-semibold cursor-pointer transition-all ${
                        isSelected
                          ? "bg-white text-black shadow-xs font-bold"
                          : "text-neutral-400 hover:text-white hover:bg-white/4"
                      }`}
                    >
                      {lvl}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* SEARCH & COUNTER ROW (With Repositioned Saved Queue Toggle) */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-white/6">
              <div className="flex flex-wrap items-center gap-3">
                <div className="flex items-center gap-2 text-xs font-mono text-neutral-400">
                  <Layers className="h-3.5 w-3.5 text-neutral-400" />
                  <span>
                    {filtered.length} {filtered.length === 1 ? "project" : "projects"}
                  </span>
                </div>

                <div className="h-3.5 w-px bg-white/10 hidden sm:block" />

                {/* Repositioned Saved Queue Toggle */}
                <button
                  type="button"
                  aria-pressed={showSavedOnly}
                  onClick={() => setShowSavedOnly(!showSavedOnly)}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold cursor-pointer transition-all border ${
                    showSavedOnly
                      ? "bg-indigo-600 text-white border-indigo-500 shadow-sm font-bold"
                      : "border-white/10 bg-white/3 text-neutral-300 hover:text-white hover:bg-white/7"
                  }`}
                >
                  <Bookmark className={`h-3 w-3 ${showSavedOnly ? "fill-white text-white" : "text-neutral-400"}`} />
                  <span>Saved Queue{savedProjects.length > 0 ? ` (${savedProjects.length})` : ""}</span>
                </button>

                {(selectedTrack || selectedLevel || search || showSavedOnly) && (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedTrack(null);
                      setSelectedLevel(null);
                      setSearch("");
                      setShowSavedOnly(false);
                    }}
                    className="inline-flex items-center gap-1 text-[11px] text-neutral-400 hover:text-white cursor-pointer ml-1"
                  >
                    <X className="h-3 w-3" />
                    <span>Clear filters</span>
                  </button>
                )}
              </div>

              {/* Search Bar with Ctrl+K */}
              <div className="relative w-full sm:w-64">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-neutral-400" />
                <input
                  ref={searchInputRef}
                  type="text"
                  aria-label="Search projects"
                  placeholder="Search anything..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="w-full rounded-xl border border-white/10 bg-[#0A0A0E] py-1.5 pl-8 pr-16 text-xs text-white placeholder-neutral-500 outline-none transition-colors focus:border-white/30 font-mono shadow-xs"
                />
                {search ? (
                  <button
                    type="button"
                    aria-label="Clear search query"
                    onClick={() => setSearch("")}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-white cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                ) : (
                  <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 rounded border border-white/10 px-1 py-0.2 text-[9px] font-mono text-neutral-400">
                    Ctrl K
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* ───────────────── 3. PROJECT CARDS GRID (2 IN ONE LINE) ───────────────── */}
          {isLoading ? (
            <div className="flex flex-col items-center justify-center py-24 gap-3">
              <Loader2 className="h-7 w-7 animate-spin text-white" />
              <p className="font-mono text-xs text-neutral-400">Loading curriculum projects...</p>
            </div>
          ) : loadError && projects.length === 0 ? (
            <div className="mx-auto my-8 max-w-lg rounded-2xl border border-rose-900/40 bg-[#0A0A0E] p-7 text-center shadow-2xl">
              <div className="mx-auto mb-3.5 flex h-11 w-11 items-center justify-center rounded-xl border border-rose-800/40 bg-rose-950/40 text-rose-400">
                <AlertTriangle className="h-5 w-5" />
              </div>
              <h3 className="font-sans text-sm font-bold text-white mb-1.5">
                Curriculum Service Offline
              </h3>
              <p className="text-xs text-neutral-400 mb-4 leading-relaxed">{loadError}</p>
              <button
                type="button"
                onClick={loadProjects}
                className="btn-primary inline-flex items-center gap-1.5 text-xs"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>Retry Connection</span>
              </button>
            </div>
          ) : filtered.length === 0 ? (
            <div className="rounded-2xl border border-white/8 bg-[#0A0A0E] p-12 text-center shadow-xl">
              <p className="font-sans text-sm font-semibold text-white mb-1">
                No projects matched your criteria.
              </p>
              <p className="text-xs text-neutral-400 mb-4">
                Try clearing your track or level filters to view all projects.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSelectedTrack(null);
                  setSelectedLevel(null);
                  setSearch("");
                  setShowSavedOnly(false);
                }}
                className="btn-secondary text-xs"
              >
                Clear All Filters
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5">
              {filtered.map((project) => (
                <ProjectCard key={project.id} project={project} />
              ))}
            </div>
          )}
        </div>
      </main>
    </>
  );
}
