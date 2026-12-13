"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  Laptop,
  Loader2,
  LogOut,
  Shield,
  Trash2,
  X,
} from "lucide-react";
import { GitHubSignInButton } from "@/components/GitHubSignInButton";
import { useAuth } from "@/context/AuthContext";
import { api, type UserSessionItem } from "@/lib/api";

interface AccountSecurityModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function AccountSecurityModal({ isOpen, onClose }: AccountSecurityModalProps) {
  const router = useRouter();
  const { user, logout, logoutAll, deleteAccount, updateProfile } = useAuth();

  const [sessions, setSessions] = useState<UserSessionItem[]>([]);
  const [loadingSessions, setLoadingSessions] = useState(true);
  const [revokingId, setRevokingId] = useState<string | null>(null);
  const [revokingAll, setRevokingAll] = useState(false);
  const [savingEmailPref, setSavingEmailPref] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [deleteText, setDeleteText] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen || !user) return;
    let cancelled = false;

    api
      .getSessions()
      .then((res) => {
        if (!cancelled) {
          setSessions(res.sessions || []);
          setError(null);
        }
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : "Could not load active sessions.");
      })
      .finally(() => {
        if (!cancelled) setLoadingSessions(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, user]);

  if (!isOpen || !user) return null;

  const hasGoogle = user.authProviders?.includes("google");
  const hasGithub = user.authProviders?.includes("github");

  const handleRevokeSession = async (sessionId: string) => {
    setRevokingId(sessionId);
    setError(null);
    setNotice(null);
    try {
      const res = await api.revokeSession(sessionId);
      if (res.revokedCurrent) {
        await logout();
        onClose();
        router.replace("/login");
        return;
      }
      setSessions((prev) => prev.filter((s) => s.id !== sessionId));
      setNotice("Session revoked.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not revoke session.");
    } finally {
      setRevokingId(null);
    }
  };

  const handleLogoutAll = async () => {
    setRevokingAll(true);
    setError(null);
    try {
      await logoutAll();
      onClose();
      router.replace("/login");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not sign out of all devices.");
      setRevokingAll(false);
    }
  };

  const handleToggleEmailNotifications = async () => {
    if (savingEmailPref) return;
    const nextValue = !(user.emailNotifications !== false);
    setSavingEmailPref(true);
    setError(null);
    setNotice(null);
    try {
      await updateProfile({ emailNotifications: nextValue });
      setNotice(nextValue ? "Email notifications enabled." : "Email notifications paused.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update email preferences.");
    } finally {
      setSavingEmailPref(false);
    }
  };

  const handleExport = async () => {
    setExporting(true);
    setError(null);
    setNotice(null);
    try {
      await api.exportAccountData();
      setNotice("Your data export download has started.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not export your data.");
    } finally {
      setExporting(false);
    }
  };

  const handleDeleteAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (deleteText !== "DELETE") {
      setError('Type "DELETE" to permanently remove your account.');
      return;
    }
    setDeleting(true);
    setError(null);
    try {
      await deleteAccount(deleteText);
      onClose();
      router.replace("/");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete your account.");
      setDeleting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 overflow-y-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget && !deleting && !revokingAll) onClose();
      }}
    >
      <div className="w-full max-w-2xl rounded-2xl border border-white/10 bg-[#0A0A0E] p-6 shadow-2xl max-h-[88vh] overflow-y-auto space-y-6">
        <div className="flex items-center justify-between pb-3 border-b border-white/8">
          <div className="flex items-center gap-2.5">
            <Shield className="h-4 w-4 text-emerald-400" />
            <h3 className="font-sans text-base font-bold text-white">Security &amp; Account</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={deleting || revokingAll}
            className="text-neutral-400 hover:text-white cursor-pointer disabled:opacity-40"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {error && (
          <div className="rounded-xl border border-rose-500/30 bg-rose-950/30 p-3 text-xs text-rose-200 flex items-start gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0 text-rose-400 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {notice && (
          <div className="rounded-xl border border-emerald-500/30 bg-emerald-950/30 p-3 text-xs text-emerald-200 flex items-start gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400 mt-0.5" />
            <span>{notice}</span>
          </div>
        )}

        {/* Linked Sign-In Providers */}
        <section className="space-y-2.5">
          <h4 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-neutral-400">
            Connected Sign-In Methods
          </h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="flex items-center justify-between rounded-xl border border-white/8 bg-[#07070A] px-3.5 py-2.5 text-xs">
              <span className="text-neutral-200 font-medium">Google</span>
              <span
                className={`rounded px-2 py-0.5 font-mono text-[10px] ${
                  hasGoogle
                    ? "border border-emerald-500/30 bg-emerald-950/40 text-emerald-300"
                    : "border border-white/10 bg-white/4 text-neutral-500"
                }`}
              >
                {hasGoogle ? "Connected" : "Not linked"}
              </span>
            </div>

            <div className="flex items-center justify-between rounded-xl border border-white/8 bg-[#07070A] px-3.5 py-2.5 text-xs gap-2">
              <span className="text-neutral-200 font-medium">GitHub</span>
              {hasGithub ? (
                <span className="rounded border border-emerald-500/30 bg-emerald-950/40 px-2 py-0.5 font-mono text-[10px] text-emerald-300">
                  Connected
                </span>
              ) : (
                <GitHubSignInButton
                  nextPath="/profile"
                  mode="link"
                  label="Connect"
                  onError={(msg) => setError(msg)}
                  className="px-2.5! py-1! text-[11px]! rounded-md!"
                />
              )}
            </div>
          </div>
        </section>

        {/* Active Sessions */}
        <section className="space-y-3 border-t border-white/8 pt-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h4 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-neutral-400">
                Active Sessions
              </h4>
              <p className="text-[11px] text-neutral-500 mt-0.5">
                Revoke individual devices or sign out everywhere immediately.
              </p>
            </div>
            <button
              type="button"
              onClick={() => void handleLogoutAll()}
              disabled={revokingAll || loadingSessions}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-white/10 transition-colors cursor-pointer disabled:opacity-50"
            >
              {revokingAll ? <Loader2 className="h-3 w-3 animate-spin" /> : <LogOut className="h-3 w-3" />}
              <span>Sign out all devices</span>
            </button>
          </div>

          {loadingSessions ? (
            <div className="flex items-center justify-center py-6 text-neutral-400 gap-2 text-xs">
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Loading sessions...</span>
            </div>
          ) : sessions.length === 0 ? (
            <p className="rounded-xl border border-white/8 bg-[#07070A] p-4 text-xs text-neutral-400 text-center">
              No active session details recorded yet.
            </p>
          ) : (
            <div className="space-y-2">
              {sessions.map((s) => (
                <div
                  key={s.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-white/8 bg-[#07070A] px-3.5 py-2.5 text-xs"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <Laptop className="h-4 w-4 shrink-0 text-neutral-400" />
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-medium text-white truncate">{s.deviceLabel}</span>
                        {s.isCurrent && (
                          <span className="rounded border border-emerald-500/30 bg-emerald-950/40 px-1.5 py-0.5 font-mono text-[9px] text-emerald-300">
                            Current
                          </span>
                        )}
                        <span className="rounded border border-white/10 bg-white/4 px-1.5 py-0.5 font-mono text-[9px] uppercase text-neutral-400">
                          {s.provider}
                        </span>
                      </div>
                      <p className="font-mono text-[10px] text-neutral-500 mt-0.5 truncate">
                        IP: {s.ipAddress} · Last active {new Date(s.lastActiveAt).toLocaleString()}
                      </p>
                    </div>
                  </div>
                  {!s.isCurrent && (
                    <button
                      type="button"
                      onClick={() => void handleRevokeSession(s.id)}
                      disabled={revokingId === s.id}
                      className="shrink-0 rounded-lg border border-white/10 px-2.5 py-1 text-[11px] text-neutral-300 hover:border-rose-500/40 hover:bg-rose-950/30 hover:text-rose-200 transition-colors cursor-pointer disabled:opacity-50"
                    >
                      {revokingId === s.id ? "Revoking..." : "Revoke"}
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Email Preferences & Data Export */}
        <section className="space-y-3 border-t border-white/8 pt-5">
          <div className="flex items-center justify-between gap-3 rounded-xl border border-white/8 bg-[#07070A] p-4">
            <div>
              <h4 className="text-xs font-semibold text-white">Email Notifications</h4>
              <p className="text-[11px] text-neutral-400 mt-0.5">
                Receive emails for discussion replies, accepted solutions, and resolved curriculum reports.
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={user.emailNotifications !== false}
              onClick={() => void handleToggleEmailNotifications()}
              disabled={savingEmailPref}
              className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors cursor-pointer disabled:opacity-50 ${
                user.emailNotifications !== false
                  ? "border-emerald-500/40 bg-emerald-500/30"
                  : "border-white/15 bg-white/5"
              }`}
            >
              <span
                className={`inline-block h-4 w-4 rounded-full bg-white transition-transform ${
                  user.emailNotifications !== false ? "translate-x-5.5" : "translate-x-1"
                }`}
              />
            </button>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-xl border border-white/8 bg-[#07070A] p-4">
            <div>
              <h4 className="text-xs font-semibold text-white">Export Personal Data</h4>
              <p className="text-[11px] text-neutral-400 mt-0.5">
                Download a JSON archive of your profile, project progress, notes, discussions, and reviews.
              </p>
            </div>
            <button
              type="button"
              onClick={() => void handleExport()}
              disabled={exporting}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-white px-3.5 py-1.5 text-xs font-semibold text-black hover:bg-neutral-200 transition-colors cursor-pointer disabled:opacity-50"
            >
              {exporting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}
              <span>{exporting ? "Exporting..." : "Export JSON"}</span>
            </button>
          </div>
        </section>

        {/* Danger Zone: Delete Account */}
        <section className="space-y-3 border-t border-white/8 pt-5">
          <div className="rounded-xl border border-rose-500/25 bg-rose-950/15 p-4 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <h4 className="text-xs font-semibold text-rose-200 flex items-center gap-1.5">
                  <Trash2 className="h-3.5 w-3.5 text-rose-400" />
                  <span>Delete Account</span>
                </h4>
                <p className="text-[11px] text-rose-200/75 mt-0.5">
                  Permanently removes your profile, enrollments, phase notes, discussions, comments, and sessions. This cannot be undone.
                </p>
              </div>
              {!showDeleteConfirm && (
                <button
                  type="button"
                  onClick={() => {
                    setShowDeleteConfirm(true);
                    setError(null);
                  }}
                  className="shrink-0 rounded-lg border border-rose-500/40 bg-rose-950/50 px-3 py-1.5 text-xs font-semibold text-rose-200 hover:bg-rose-900/60 transition-colors cursor-pointer"
                >
                  Delete Account
                </button>
              )}
            </div>

            {showDeleteConfirm && (
              <form onSubmit={handleDeleteAccount} className="space-y-2.5 border-t border-rose-500/20 pt-3">
                <label className="block text-[11px] text-rose-200">
                  Type <code className="rounded bg-black/50 px-1.5 py-0.5 font-mono font-bold text-white">DELETE</code> to confirm permanent deletion:
                </label>
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                  <input
                    type="text"
                    value={deleteText}
                    onChange={(e) => setDeleteText(e.target.value)}
                    placeholder="DELETE"
                    className="flex-1 rounded-lg border border-rose-500/30 bg-[#050507] px-3 py-1.5 text-xs font-mono text-white outline-none focus:border-rose-400"
                  />
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setShowDeleteConfirm(false);
                        setDeleteText("");
                      }}
                      disabled={deleting}
                      className="rounded-lg border border-white/10 px-3 py-1.5 text-xs text-neutral-300 hover:text-white cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={deleting || deleteText !== "DELETE"}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-rose-500 disabled:opacity-40 cursor-pointer"
                    >
                      {deleting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                      <span>{deleting ? "Deleting..." : "Confirm Delete"}</span>
                    </button>
                  </div>
                </div>
              </form>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
