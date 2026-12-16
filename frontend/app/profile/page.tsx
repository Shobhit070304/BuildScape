"use client";

import { useState, useEffect } from "react";
import type { FormEvent } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import Image from "next/image";
import {
  LogOut,
  ArrowRight,
  Loader2,
  FolderOpen,
  X,
  Flag,
  ShieldCheck,
  Sparkles,
  ExternalLink,
  Star,
  Bookmark,
  Pencil,
  Shield,
  Download,
} from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { ActivityHeatmap } from "@/components/ActivityHeatmap";
import { ReviewModal } from "@/components/ReviewModal";
import { AccountSecurityModal } from "@/components/AccountSecurityModal";
import { GitHubSignInButton } from "@/components/GitHubSignInButton";
import { useAuth } from "@/context/AuthContext";
import {
  api,
  type EnrolledProjectItem,
  type UserReportedIssue,
  type CurriculumIssueStatus,
} from "@/lib/api";
import { TechIcon } from "@/components/TechBadge";
import { downloadProjectNotesMarkdown } from "@/lib/phaseUtils";

const GoogleSignInButton = dynamic(
  () => import("@/components/GoogleSignInButton").then((m) => m.GoogleSignInButton),
  { ssr: false }
);

const STATUS_STYLES: Record<
  CurriculumIssueStatus,
  { label: string; badge: string }
> = {
  open: { label: "Pending Review", badge: "border-amber-800/50 bg-amber-950/30 text-amber-300" },
  in_review: { label: "In Review", badge: "border-sky-800/50 bg-sky-950/30 text-sky-300" },
  resolved: { label: "Resolved", badge: "border-emerald-800/50 bg-emerald-950/30 text-emerald-300" },
};

export default function ProfilePage() {
  const { user, isLoading: authLoading, savedProjects, login, logout, updateUsername, updateProfile, toggleSaveProject } = useAuth();
  const [enrollments, setEnrollments] = useState<EnrolledProjectItem[]>([]);
  const [loadingEnrollments, setLoadingEnrollments] = useState(false);
  const [issues, setIssues] = useState<UserReportedIssue[]>([]);
  const [signInError, setSignInError] = useState<string | null>(null);
  const [logoutError, setLogoutError] = useState<string | null>(null);

  // Review & Saved projects state
  const [myReview, setMyReview] = useState<{
    id: string;
    rating: number;
    headline: string;
    comment: string;
    createdAt?: string;
  } | null>(null);
  const [savedDetailedProjects, setSavedDetailedProjects] = useState<
    Array<{
      _id: string;
      slug: string;
      title: string;
      track: string;
      difficulty: string;
      estimatedHours: number;
      tagline?: string;
    }>
  >([]);

  // Modals for Actions
  const [showEditModal, setShowEditModal] = useState(false);
  const [showIssuesModal, setShowIssuesModal] = useState(false);
  const [showReviewModal, setShowReviewModal] = useState(false);
  const [showSecurityModal, setShowSecurityModal] = useState(false);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      if (params.get("tab") === "account") {
        queueMicrotask(() => setShowSecurityModal(true));
      }
    }
  }, []);

  // Profile Edit fields
  const [usernameDraft, setUsernameDraft] = useState("");
  const [usernameError, setUsernameError] = useState<string | null>(null);
  const [nameDraft, setNameDraft] = useState("");
  const [bioDraft, setBioDraft] = useState("");
  const [locationDraft, setLocationDraft] = useState("");
  const [githubDraft, setGithubDraft] = useState("");
  const [twitterDraft, setTwitterDraft] = useState("");
  const [portfolioDraft, setPortfolioDraft] = useState("");
  const [linkedinDraft, setLinkedinDraft] = useState("");
  const [skillsList, setSkillsList] = useState<string[]>([]);
  const [skillInput, setSkillInput] = useState("");
  const [savingProfile, setSavingProfile] = useState(false);

  useEffect(() => {
    if (user) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setUsernameDraft(user.username || "");
      setNameDraft(user.name || "");
      setBioDraft(user.bio || "");
      setLocationDraft(user.location || "");
      setGithubDraft(user.githubUrl || "");
      setTwitterDraft(user.twitterUrl || "");
      setPortfolioDraft(user.portfolioUrl || "");
      setLinkedinDraft(user.linkedinUrl || "");
      setSkillsList(user.skills || []);
    }
  }, [user]);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setLoadingEnrollments(true);

    api
      .getEnrolledProjects()
      .then((data) => {
        if (!cancelled && data?.enrollments) setEnrollments(data.enrollments);
      })
      .catch(() => {
        if (!cancelled) setEnrollments([]);
      })
      .finally(() => {
        if (!cancelled) setLoadingEnrollments(false);
      });

    api
      .getMyIssues()
      .then((data) => {
        if (!cancelled && data?.issues) setIssues(data.issues);
      })
      .catch(() => {
        if (!cancelled) setIssues([]);
      });

    api
      .getMyReview()
      .then((data) => {
        if (!cancelled && data?.review) setMyReview(data.review);
      })
      .catch(() => {});

    api
      .getMySavedProjects()
      .then((data) => {
        if (!cancelled && data?.projects) setSavedDetailedProjects(data.projects);
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [user]);

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    setUsernameError(null);
    try {
      if (usernameDraft !== user?.username) {
        await updateUsername(usernameDraft.trim());
      }
      await updateProfile({
        name: nameDraft.trim(),
        bio: bioDraft.trim(),
        location: locationDraft.trim(),
        githubUrl: githubDraft.trim(),
        twitterUrl: twitterDraft.trim(),
        portfolioUrl: portfolioDraft.trim(),
        linkedinUrl: linkedinDraft.trim(),
        skills: skillsList,
      });
      setShowEditModal(false);
    } catch (err) {
      setUsernameError(err instanceof Error ? err.message : "Failed to save profile changes.");
    } finally {
      setSavingProfile(false);
    }
  };

  const handleAddSkill = (e: React.KeyboardEvent | React.MouseEvent) => {
    if ("key" in e && e.key !== "Enter") return;
    e.preventDefault();
    const trimmed = skillInput.trim();
    if (trimmed && !skillsList.includes(trimmed)) {
      setSkillsList([...skillsList, trimmed]);
      setSkillInput("");
    }
  };

  const [exportingSlug, setExportingSlug] = useState<string | null>(null);
  const [notesExportNotice, setNotesExportNotice] = useState<string | null>(null);

  const completedProjectsCount = enrollments.filter(
    (item) => Boolean(item.completedAt) || item.completedCount >= (item.totalPhases || 5)
  ).length;

  const totalCompletedPhases = enrollments.reduce((acc, curr) => acc + curr.completedCount, 0);

  const activeResumeBuild = enrollments.find(
    (item) => !item.completedAt && item.completedCount < (item.totalPhases || 1)
  );

  const handleExportProjectNotes = async (slug: string, title: string) => {
    setExportingSlug(slug);
    setNotesExportNotice(null);
    try {
      const data = await api.exportProjectNotes(slug);
      if (data.notes.length === 0) {
        setNotesExportNotice(`No saved notes found for ${title} yet.`);
        return;
      }
      downloadProjectNotesMarkdown(data);
      setNotesExportNotice(
        `Exported ${data.notes.length} phase note${data.notes.length === 1 ? "" : "s"} for ${title}.`
      );
    } catch (err) {
      setNotesExportNotice(err instanceof Error ? err.message : "Could not export notes.");
    } finally {
      setExportingSlug(null);
    }
  };

  const joinedMonthYear = user?.createdAt
    ? new Date(user.createdAt).toLocaleDateString("en-US", { month: "short", year: "numeric" })
    : "Member";

  return (
    <>
      <Navbar />
      <main className="min-h-screen w-full bg-bg pb-24 pt-8 text-white relative overflow-hidden">
        {/* Ambient Gradient Lighting */}
        <div
          className="pointer-events-none absolute left-1/2 top-0 h-112.5 w-full max-w-6xl -translate-x-1/2 bg-[radial-gradient(ellipse_70%_50%_at_50%_-10%,rgba(99,102,241,0.14),rgba(147,51,234,0.05)_40%,transparent_75%)]"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute right-[-10%] top-[30%] h-112.5 w-112.5 rounded-full bg-[radial-gradient(circle,rgba(16,185,129,0.05)_0%,transparent_70%)] blur-[100px]"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute left-[-10%] bottom-[20%] h-125 w-125 rounded-full bg-[radial-gradient(circle,rgba(99,102,241,0.05)_0%,transparent_70%)] blur-[110px]"
          aria-hidden="true"
        />
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 relative">
          {authLoading ? (
            <div className="flex h-56 items-center justify-center">
              <Loader2 className="h-6 w-6 animate-spin text-white" />
            </div>
          ) : !user ? (
            /* Not logged in */
            <div className="mx-auto max-w-sm py-20 text-center">
              <h1 className="mb-2 font-serif text-2xl font-bold text-white">
                BuildScape Profile
              </h1>
              <p className="mb-6 text-xs text-neutral-400 leading-relaxed">
                Sign in with Google or GitHub to view your active projects and developer stats.
              </p>
              <div className="flex flex-col items-center gap-3">
                <div className="flex justify-center scale-95 origin-center">
                  <GoogleSignInButton
                    onSuccess={(res) => {
                      if (res.credential) void login(res.credential);
                    }}
                    onError={() => setSignInError("Sign-in failed. Please try again.")}
                    shape="pill"
                    theme="filled_black"
                    size="medium"
                  />
                </div>
                <GitHubSignInButton
                  nextPath="/profile"
                  onError={(msg) => setSignInError(msg)}
                  className="w-60"
                />
              </div>
              {signInError && <p className="mt-3 text-xs text-rose-300">{signInError}</p>}
              <div className="mt-4">
                <Link
                  href="/login?next=/profile"
                  className="text-[11px] text-neutral-400 hover:text-white underline underline-offset-2 transition-colors"
                >
                  Or open dedicated Sign In page
                </Link>
              </div>
            </div>
          ) : (
            /* ───────────────── MINIMAL PROFILE LAYOUT (IMAGE 2) ───────────────── */
            <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 items-start">
              {/* ── Left Column: Identity, Big Stats, and Recent Activity (8 Cols) ── */}
              <div className="lg:col-span-8 space-y-8">
                {/* User Identity Header */}
                <div className="flex items-center gap-4">
                  {user.avatar ? (
                    <Image
                      src={user.avatar}
                      alt={user.name}
                      width={52}
                      height={52}
                      className="rounded-full border border-white/20 shadow-md shrink-0 object-cover"
                    />
                  ) : (
                    <div className="flex h-13 w-13 shrink-0 items-center justify-center rounded-full border border-white/20 bg-white/8 font-serif text-xl font-bold text-white">
                      {user.name[0]?.toUpperCase() || "S"}
                    </div>
                  )}

                  <div>
                    <div className="flex items-center gap-2.5">
                      <h1 className="font-sans text-2xl font-extrabold tracking-tight text-white leading-tight">
                        {user.name}
                      </h1>
                      <button
                        type="button"
                        onClick={() => setShowEditModal(true)}
                        className="rounded-md border border-white/10 bg-white/4 px-2 py-0.5 text-[10px] font-mono text-neutral-400 hover:text-white hover:border-white/20 transition-colors cursor-pointer"
                      >
                        Edit Profile
                      </button>
                    </div>
                    <p className="font-mono text-xs text-neutral-400 mt-0.5">
                      @{user.username} · {user.email} · joined {joinedMonthYear}
                    </p>
                    {user.location && (
                      <p className="text-xs text-neutral-400 mt-1">📍 {user.location}</p>
                    )}
                    {user.bio && (
                      <p className="text-xs text-neutral-300 mt-2 max-w-xl leading-relaxed">{user.bio}</p>
                    )}
                    {user.skills && user.skills.length > 0 && (
                      <div className="flex flex-wrap items-center gap-1.5 mt-2.5">
                        {user.skills.map((skill) => (
                          <span
                            key={skill}
                            className="rounded-md bg-white/5 border border-white/10 px-2 py-0.5 text-[10px] font-mono text-neutral-300"
                          >
                            {skill}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                {/* Where Did I Leave Off Resume Banner */}
                {activeResumeBuild && (() => {
                  const totalPhases = activeResumeBuild.totalPhases || 1;
                  const phaseNum = Math.min(activeResumeBuild.currentPhaseIndex + 1, totalPhases);
                  const pct = Math.min(100, Math.round((activeResumeBuild.completedCount / totalPhases) * 100));
                  return (
                    <Link
                      href={`/projects/${activeResumeBuild.project.slug}/workspace`}
                      className="group flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-indigo-500/25 bg-[#0A0A0E] p-4 transition-all hover:border-indigo-400/50 hover:bg-surface-card"
                    >
                      <div className="min-w-0">
                        <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-indigo-400">
                          CONTINUE BUILDING
                        </span>
                        <h2 className="mt-0.5 font-sans text-sm font-bold text-white truncate">
                          {activeResumeBuild.project.title}
                        </h2>
                        <p className="font-mono text-xs text-neutral-400 mt-0.5 truncate">
                          Phase {phaseNum} of {totalPhases}
                          {activeResumeBuild.currentPhaseTitle ? `: ${activeResumeBuild.currentPhaseTitle}` : ""} · {pct}% complete
                        </p>
                      </div>
                      <span className="inline-flex shrink-0 items-center gap-1.5 self-start sm:self-center rounded-lg bg-white px-3.5 py-2 text-xs font-semibold text-black group-hover:bg-neutral-200 transition-colors">
                        <span>Resume</span>
                        <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                      </span>
                    </Link>
                  );
                })()}

                {/* Minimal High-Impact Stats Bar (3 Big Numbers matching screenshot) */}
                <div className="flex items-center gap-12 sm:gap-16 pt-2">
                  <div>
                    <div className="font-mono text-3xl sm:text-4xl font-extrabold text-white">
                      {String(completedProjectsCount).padStart(2, "0")}
                    </div>
                    <div className="font-mono text-[10px] tracking-widest text-neutral-500 uppercase mt-1">
                      SHIPPED
                    </div>
                  </div>

                  <div>
                    <div className="font-mono text-3xl sm:text-4xl font-extrabold text-white">
                      {String(enrollments.length).padStart(2, "0")}
                    </div>
                    <div className="font-mono text-[10px] tracking-widest text-neutral-500 uppercase mt-1">
                      ACTIVE
                    </div>
                  </div>

                  <div>
                    <div className="font-mono text-3xl sm:text-4xl font-extrabold text-white">
                      {String(totalCompletedPhases).padStart(2, "0")}
                    </div>
                    <div className="font-mono text-[10px] tracking-widest text-neutral-500 uppercase mt-1">
                      PHASES
                    </div>
                  </div>
                </div>

                {/* ── DAILY BUILDING HEATMAP & CODING STREAK ── */}
                {user.username && (
                  <ActivityHeatmap username={user.username} />
                )}

                {/* ── RECENT ACTIVITY SECTION ── */}
                <section className="pt-2">
                  <div className="flex items-center justify-between mb-4 border-b border-white/8 pb-2">
                    <span className="text-[11px] font-mono font-semibold uppercase tracking-wider text-purple-400">
                      RECENT ACTIVITY
                    </span>
                    <span className="font-mono text-xs text-neutral-500">
                      {enrollments.length} tracked
                    </span>
                  </div>

                  {notesExportNotice && (
                    <p className="mb-3 rounded-lg border border-white/10 bg-[#0A0A0E] px-3 py-2 font-mono text-[11px] text-neutral-300">
                      {notesExportNotice}
                    </p>
                  )}

                  {loadingEnrollments ? (
                    <div className="flex h-28 items-center justify-center">
                      <Loader2 className="h-5 w-5 animate-spin text-white" />
                    </div>
                  ) : enrollments.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-white/10 bg-[#0A0A0E] p-6 text-center">
                      <FolderOpen className="mx-auto mb-2 h-7 w-7 text-neutral-500" />
                      <p className="text-xs text-neutral-400 mb-3">No active projects yet.</p>
                      <Link
                        href="/projects"
                        className="inline-flex items-center gap-1.5 rounded-lg bg-white px-3 py-1.5 text-xs font-semibold text-black hover:bg-neutral-200"
                      >
                        <span>Browse Projects</span>
                        <ArrowRight className="h-3 w-3" />
                      </Link>
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {enrollments.map((item) => {
                        const isComplete =
                          Boolean(item.completedAt) ||
                          item.completedCount >= (item.totalPhases || 5);

                        return (
                          <div
                            key={item.enrollmentId}
                            className="group flex items-center justify-between rounded-xl border border-white/8 bg-[#0A0A0E] p-3.5 sm:p-4 transition-all hover:border-white/20 hover:bg-surface-card shadow-xs"
                          >
                            <div className="flex items-center gap-3.5 min-w-0">
                              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-surface-card text-white shadow-sm">
                                <TechIcon name={item.project.track} className="h-5 w-5 shrink-0" />
                              </div>
                              <div className="min-w-0">
                                <div className="flex items-center gap-2">
                                  <h3 className="font-sans font-bold text-sm text-white group-hover:text-neutral-100 truncate">
                                    {item.project.title}
                                  </h3>
                                  {isComplete && (
                                    <span className="rounded border border-emerald-500/30 bg-emerald-950/40 px-1.5 py-0.2 text-[9px] font-mono text-emerald-300">
                                      Done
                                    </span>
                                  )}
                                </div>
                                <p className="font-mono text-[11px] text-neutral-400 mt-0.5 truncate">
                                  {item.project.track} · {item.project.difficulty} · started{" "}
                                  {item.enrolledAt
                                    ? (() => {
                                        const days = Math.floor(
                                          (Date.now() - new Date(item.enrolledAt).getTime()) /
                                            (1000 * 60 * 60 * 24)
                                        );
                                        if (days <= 0) return "today";
                                        if (days === 1) return "yesterday";
                                        if (days < 30) return `${days} days ago`;
                                        return new Date(item.enrolledAt).toLocaleDateString("en-US", {
                                          month: "short",
                                          year: "numeric",
                                        });
                                      })()
                                    : "recently"}
                                </p>
                              </div>
                            </div>

                            <div className="flex items-center gap-2 shrink-0 ml-3">
                              <button
                                type="button"
                                onClick={() => void handleExportProjectNotes(item.project.slug, item.project.title)}
                                disabled={exportingSlug === item.project.slug}
                                className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/[0.03] px-2.5 py-1.5 text-[11px] font-mono text-neutral-300 hover:border-white/25 hover:text-white disabled:opacity-40 transition-colors cursor-pointer"
                                title="Export all saved notes for this project (.md)"
                              >
                                <Download className="h-3 w-3" />
                                <span className="hidden sm:inline">
                                  {exportingSlug === item.project.slug ? "Exporting…" : "Export Notes"}
                                </span>
                              </button>
                              <Link
                                href={`/projects/${item.project.slug}/workspace`}
                                className="flex h-8 w-8 items-center justify-center rounded-lg text-neutral-400 group-hover:text-white transition-colors cursor-pointer"
                                title="Open Workspace"
                              >
                                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                              </Link>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </section>

                {/* ── SAVED TO BUILD QUEUE ── */}
                {savedProjects && savedProjects.length > 0 && (
                  <section className="pt-2">
                    <div className="flex items-center justify-between mb-4 border-b border-white/8 pb-2">
                      <span className="text-[11px] font-mono font-semibold uppercase tracking-wider text-indigo-400 flex items-center gap-1.5">
                        <Bookmark className="h-3 w-3 fill-indigo-400" />
                        <span>SAVED TO BUILD QUEUE</span>
                      </span>
                      <span className="font-mono text-xs text-neutral-500">
                        {savedProjects.length} bookmarked
                      </span>
                    </div>

                    <div className="space-y-2.5">
                      {savedProjects.map((slug) => {
                        const detail = savedDetailedProjects.find((p) => p.slug === slug);
                        return (
                          <div
                            key={slug}
                            className="flex items-center justify-between rounded-xl border border-white/8 bg-[#0A0A0E] p-3.5 sm:p-4 hover:border-white/20 transition-all"
                          >
                            <div className="min-w-0 pr-3">
                              <div className="flex items-center gap-2">
                                <h4 className="font-sans font-bold text-xs sm:text-sm text-white truncate">
                                  {detail?.title || slug.replace(/-/g, " ")}
                                </h4>
                                {detail?.difficulty && (
                                  <span className="text-[9px] font-mono rounded bg-white/6 border border-white/10 px-1.5 py-0.2 text-neutral-300 shrink-0">
                                    {detail.difficulty}
                                  </span>
                                )}
                              </div>
                              <p className="font-mono text-[10px] text-neutral-400 mt-0.5 truncate">
                                {detail?.track ? `${detail.track} · ` : ""}
                                {detail?.estimatedHours ? `${detail.estimatedHours}h build · ` : ""}
                                Bookmarked for your learning queue
                              </p>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              <button
                                type="button"
                                onClick={() => void toggleSaveProject(slug)}
                                title="Remove from saved queue"
                                className="p-1.5 text-neutral-500 hover:text-rose-400 transition-colors cursor-pointer"
                              >
                                <X className="h-3.5 w-3.5" />
                              </button>
                              <Link
                                href={`/projects/${slug}`}
                                className="inline-flex items-center gap-1 rounded-lg bg-white/6 border border-white/10 px-3 py-1 font-mono text-[11px] text-white hover:bg-white hover:text-black transition-colors shrink-0"
                              >
                                <span>View</span>
                                <ArrowRight className="h-3 w-3" />
                              </Link>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </section>
                )}

                {/* ── MY PLATFORM REVIEW & FEEDBACK ── */}
                <section className="pt-2">
                  <div className="flex items-center justify-between mb-4 border-b border-white/8 pb-2">
                    <span className="text-[11px] font-mono font-semibold uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
                      <Star className="h-3 w-3 fill-amber-400" />
                      <span>MY PLATFORM REVIEW</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowReviewModal(true)}
                      className="inline-flex items-center gap-1 rounded-md bg-white/4 border border-white/10 px-2 py-0.5 text-[10px] font-mono text-neutral-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                    >
                      <Pencil className="h-2.5 w-2.5" />
                      <span>{myReview ? "Edit Review" : "Write Review"}</span>
                    </button>
                  </div>

                  {myReview ? (
                    <div className="rounded-xl border border-white/8 bg-[#0A0A0E] p-4 space-y-2.5 hover:border-white/15 transition-all">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-1">
                          {[1, 2, 3, 4, 5].map((s) => (
                            <Star
                              key={s}
                              className={`h-3 w-3 ${
                                s <= myReview.rating
                                  ? "fill-amber-400 text-amber-400"
                                  : "text-neutral-600"
                              }`}
                            />
                          ))}
                          <span className="text-[10px] font-mono text-neutral-400 ml-1.5">
                            {myReview.rating}.0
                          </span>
                        </div>
                        {myReview.headline && (
                          <span className="text-[10px] font-mono rounded bg-white/5 border border-white/8 px-2 py-0.5 text-neutral-300">
                            {myReview.headline}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-neutral-200 leading-relaxed italic">
                        &ldquo;{myReview.comment}&rdquo;
                      </p>
                    </div>
                  ) : (
                    <div className="rounded-xl border border-dashed border-white/8 bg-[#0A0A0E]/50 p-4 flex flex-col sm:flex-row items-center justify-between gap-3 text-center sm:text-left">
                      <div>
                        <p className="text-xs font-semibold text-neutral-200">
                          Share your feedback &amp; rating
                        </p>
                        <p className="text-[11px] text-neutral-400 mt-0.5">
                          Help the community by sharing your experience building with BuildScape.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setShowReviewModal(true)}
                        className="rounded-lg bg-white px-3 py-1.5 text-xs font-bold text-black hover:bg-neutral-200 transition-colors shrink-0 cursor-pointer"
                      >
                        Leave a Review
                      </button>
                    </div>
                  )}
                </section>
              </div>

              {/* ── Right Column: Account & Actions Cards (4 Cols) ── */}
              <div className="lg:col-span-4 space-y-4">
                {/* ACCOUNT CARD */}
                <div className="rounded-xl border border-white/8 bg-[#0A0A0E] p-4.5 shadow-sm space-y-3 font-mono text-xs">
                  <span className="text-[10px] uppercase tracking-wider text-neutral-500 font-semibold block">
                    ACCOUNT
                  </span>

                  <div className="flex items-center justify-between pt-1">
                    <span className="text-neutral-400">ROLE</span>
                    <span className="text-white font-medium uppercase">
                      {user.role === "admin" ? "Admin" : "Member"}
                    </span>
                  </div>

                  <div className="flex items-center justify-between border-t border-white/6 pt-2">
                    <span className="text-neutral-400">JOINED</span>
                    <span className="text-neutral-300">{joinedMonthYear}</span>
                  </div>
                </div>

                {/* ACTIONS CARD */}
                <div className="rounded-xl border border-white/8 bg-[#0A0A0E] p-4.5 shadow-sm space-y-1">
                  <span className="text-[10px] uppercase tracking-wider text-neutral-500 font-mono font-semibold block mb-2">
                    ACTIONS
                  </span>

                  <button
                    type="button"
                    onClick={() => setShowEditModal(true)}
                    className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs text-neutral-300 hover:bg-white/4 hover:text-white transition-colors cursor-pointer text-left"
                  >
                    <Sparkles className="h-3.5 w-3.5 text-purple-400" />
                    <span>Configure Profile &amp; Bio</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowSecurityModal(true)}
                    className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs text-neutral-300 hover:bg-white/4 hover:text-white transition-colors cursor-pointer text-left"
                  >
                    <Shield className="h-3.5 w-3.5 text-emerald-400" />
                    <span>Security, Sessions &amp; Data</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowReviewModal(true)}
                    className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs text-neutral-300 hover:bg-white/4 hover:text-white transition-colors cursor-pointer text-left"
                  >
                    <Star className="h-3.5 w-3.5 text-amber-400" />
                    <span>Review BuildScape</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowIssuesModal(true)}
                    className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-xs text-neutral-300 hover:bg-white/4 hover:text-white transition-colors cursor-pointer"
                  >
                    <span className="flex items-center gap-2.5">
                      <Flag className="h-3.5 w-3.5 text-neutral-400" />
                      <span>Reported Issues</span>
                    </span>
                    <span className="rounded bg-white/6 px-1.5 py-0.2 font-mono text-[10px] text-neutral-400">
                      {issues.length}
                    </span>
                  </button>

                  <Link
                    href={`/profile/${user.username || "builder"}`}
                    className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs text-neutral-300 hover:bg-white/4 hover:text-white transition-colors"
                  >
                    <ExternalLink className="h-3.5 w-3.5 text-neutral-400" />
                    <span>View Public Profile</span>
                  </Link>

                  {user.role === "admin" && (
                    <Link
                      href="/admin"
                      className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-xs text-neutral-200 hover:bg-white/4 hover:text-white transition-colors"
                    >
                      <span className="flex items-center gap-2.5">
                        <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
                        <span>Admin Portal</span>
                      </span>
                      <span className="rounded border border-emerald-500/30 bg-emerald-950/40 px-1.5 py-0.2 font-mono text-[9px] uppercase text-emerald-300">
                        Admin
                      </span>
                    </Link>
                  )}

                  <div className="border-t border-white/6 pt-2 mt-2">
                    <button
                      type="button"
                      onClick={async () => {
                        setLogoutError(null);
                        try {
                          await logout();
                        } catch {
                          setLogoutError("Could not sign out. Please try again.");
                        }
                      }}
                      className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs text-neutral-400 hover:bg-red-950/20 hover:text-red-300 transition-colors cursor-pointer"
                    >
                      <LogOut className="h-3.5 w-3.5" />
                      <span>Sign out</span>
                    </button>
                    {logoutError && (
                      <p role="alert" className="mt-1 px-2.5 text-[11px] text-rose-400">
                        {logoutError}
                      </p>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* ── MODAL: Configure Profile & Bio ── */}
        {showEditModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 overflow-y-auto">
            <div className="w-full max-w-lg rounded-2xl border border-white/10 bg-[#0A0A0E] p-6 shadow-2xl max-h-[88vh] overflow-y-auto">
              <div className="flex items-center justify-between pb-3 border-b border-white/8 mb-4">
                <h3 className="font-sans text-base font-bold text-white">Configure Profile</h3>
                <button
                  type="button"
                  onClick={() => setShowEditModal(false)}
                  className="text-neutral-400 hover:text-white cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <form onSubmit={handleSaveProfile} className="space-y-3.5">
                <div>
                  <label className="block text-xs font-medium text-neutral-300 mb-1">
                    Display Name
                  </label>
                  <input
                    type="text"
                    value={nameDraft}
                    onChange={(e) => setNameDraft(e.target.value)}
                    className="w-full rounded-lg border border-white/10 bg-bg px-3 py-1.5 text-xs text-white outline-none focus:border-white/30"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-neutral-300 mb-1">
                    Username Handle
                  </label>
                  <input
                    type="text"
                    value={usernameDraft}
                    onChange={(e) => setUsernameDraft(e.target.value)}
                    className="w-full rounded-lg border border-white/10 bg-bg px-3 py-1.5 text-xs text-white font-mono outline-none focus:border-white/30"
                  />
                  {usernameError && <p className="text-[11px] text-rose-300 mt-1">{usernameError}</p>}
                </div>

                <div>
                  <label className="block text-xs font-medium text-neutral-300 mb-1">
                    Developer Bio
                  </label>
                  <textarea
                    rows={2}
                    value={bioDraft}
                    onChange={(e) => setBioDraft(e.target.value)}
                    placeholder="Short bio or headline..."
                    className="w-full rounded-lg border border-white/10 bg-bg p-2.5 text-xs text-white outline-none focus:border-white/30 resize-none"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-neutral-300 mb-1">
                      Location
                    </label>
                    <input
                      type="text"
                      maxLength={100}
                      value={locationDraft}
                      onChange={(e) => setLocationDraft(e.target.value)}
                      placeholder="e.g. Bengaluru, India"
                      className="w-full rounded-lg border border-white/10 bg-bg px-3 py-1.5 text-xs text-white outline-none focus:border-white/30"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-neutral-300 mb-1">
                      Portfolio / Website URL
                    </label>
                    <input
                      type="url"
                      maxLength={200}
                      value={portfolioDraft}
                      onChange={(e) => setPortfolioDraft(e.target.value)}
                      placeholder="https://yoursite.dev"
                      className="w-full rounded-lg border border-white/10 bg-bg px-3 py-1.5 text-xs text-white font-mono outline-none focus:border-white/30"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-neutral-300 mb-1">
                      GitHub URL
                    </label>
                    <input
                      type="url"
                      maxLength={200}
                      value={githubDraft}
                      onChange={(e) => setGithubDraft(e.target.value)}
                      placeholder="https://github.com/..."
                      className="w-full rounded-lg border border-white/10 bg-bg px-3 py-1.5 text-xs text-white font-mono outline-none focus:border-white/30"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-neutral-300 mb-1">
                      X / Twitter URL
                    </label>
                    <input
                      type="url"
                      maxLength={200}
                      value={twitterDraft}
                      onChange={(e) => setTwitterDraft(e.target.value)}
                      placeholder="https://x.com/..."
                      className="w-full rounded-lg border border-white/10 bg-bg px-3 py-1.5 text-xs text-white font-mono outline-none focus:border-white/30"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-neutral-300 mb-1">
                      LinkedIn URL
                    </label>
                    <input
                      type="url"
                      maxLength={200}
                      value={linkedinDraft}
                      onChange={(e) => setLinkedinDraft(e.target.value)}
                      placeholder="https://linkedin.com/in/..."
                      className="w-full rounded-lg border border-white/10 bg-bg px-3 py-1.5 text-xs text-white font-mono outline-none focus:border-white/30"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-neutral-300 mb-1">
                    Tech Skills (Press Enter to add)
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={skillInput}
                      onChange={(e) => setSkillInput(e.target.value)}
                      onKeyDown={handleAddSkill}
                      placeholder="e.g. Go, React, Python"
                      className="flex-1 rounded-lg border border-white/10 bg-bg px-3 py-1.5 text-xs text-white outline-none focus:border-white/30 font-mono"
                    />
                    <button
                      type="button"
                      onClick={handleAddSkill}
                      className="rounded-lg border border-white/10 bg-white/6 px-3 py-1.5 text-xs text-white hover:bg-white/10 cursor-pointer"
                    >
                      Add
                    </button>
                  </div>
                  {skillsList.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {skillsList.map((skill) => (
                        <span
                          key={skill}
                          className="inline-flex items-center gap-1 rounded bg-white/6 px-2 py-0.5 text-xs font-mono text-neutral-300"
                        >
                          <span>{skill}</span>
                          <button
                            type="button"
                            onClick={() => setSkillsList(skillsList.filter((s) => s !== skill))}
                            className="text-neutral-500 hover:text-white"
                          >
                            ×
                          </button>
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-end gap-2 pt-3 border-t border-white/8">
                  <button
                    type="button"
                    onClick={() => setShowEditModal(false)}
                    className="rounded-lg px-3 py-1.5 text-xs text-neutral-400 hover:text-white cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={savingProfile}
                    className="rounded-lg bg-white px-4 py-1.5 text-xs font-semibold text-black hover:bg-neutral-200 cursor-pointer disabled:opacity-50"
                  >
                    {savingProfile ? "Saving..." : "Save Changes"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* ── MODAL: Reported Issues ── */}
        {showIssuesModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
            <div className="w-full max-w-xl rounded-2xl border border-white/10 bg-[#0A0A0E] p-6 shadow-2xl max-h-[80vh] overflow-y-auto">
              <div className="flex items-center justify-between pb-3 border-b border-white/8 mb-4">
                <h3 className="font-sans text-base font-bold text-white">Your Reported Issues</h3>
                <button
                  type="button"
                  onClick={() => setShowIssuesModal(false)}
                  className="text-neutral-400 hover:text-white cursor-pointer"
                >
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
                      <div
                        key={issue._id}
                        className="rounded-xl border border-white/8 bg-surface-card p-3.5 text-xs"
                      >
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
        )}

        {/* Review Modal */}
        <ReviewModal
          isOpen={showReviewModal}
          onClose={() => setShowReviewModal(false)}
          onReviewSubmitted={(r) => {
            setMyReview({
              id: r.id,
              rating: r.rating,
              headline: r.headline || "BuildScape Builder",
              comment: r.comment,
              createdAt: r.createdAt,
            });
          }}
          onReviewDeleted={() => setMyReview(null)}
        />

        {/* Security, Sessions, Export & Account Deletion Modal */}
        {showSecurityModal && (
          <AccountSecurityModal
            isOpen={showSecurityModal}
            onClose={() => setShowSecurityModal(false)}
          />
        )}
      </main>
    </>
  );
}
