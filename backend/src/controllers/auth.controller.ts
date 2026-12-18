import type { Response } from "express";
import { env, getPrimaryOrigin } from "../config/env";
import { asyncHandler } from "../middleware/asyncHandler";
import {
  deleteUserAccount,
  exportUserData,
  formatAuthUser,
  getAuthProvidersStatus,
  getGitHubAuthorizeUrl,
  getUserProfile,
  handleGitHubOAuthCallback,
  linkGoogleToAccount,
  loginWithGoogle,
  unlinkProviderFromAccount,
  updateUsername,
  updateUserProfile,
} from "../services/auth.service";
import { HttpError } from "../services/httpError";
import { SESSION_TTL_SECONDS, extractRequestMeta, sessionService } from "../services/session.service";

function setSessionCookie(res: Response, token: string): void {
  const isProd = process.env.NODE_ENV === "production";
  res.cookie("bs_token", token, {
    httpOnly: true,
    secure: isProd,
    sameSite: isProd ? "none" : "lax",
    maxAge: SESSION_TTL_SECONDS * 1000,
    path: "/",
  });
}

function clearSessionCookie(res: Response): void {
  const isProd = process.env.NODE_ENV === "production";
  res.clearCookie("bs_token", {
    httpOnly: true,
    secure: isProd,
    sameSite: isProd ? "none" : "lax",
    path: "/",
  });
}

export const getProviders = asyncHandler(async (_req, res) => {
  res.json({ providers: getAuthProvidersStatus() });
});

// Handle Google credential verification and session cookie issuance.
export const googleAuth = asyncHandler(async (req, res) => {
  const credential = req.body?.credential;
  if (typeof credential !== "string" || !credential) {
    throw new HttpError(400, "Google credential is required");
  }
  const result = await loginWithGoogle(credential, extractRequestMeta(req));
  setSessionCookie(res, result.token);
  res.json({ user: result.user, isNew: result.isNew });
});

export const githubAuthStart = asyncHandler(async (req, res) => {
  const linkUserId = req.query.mode === "link" ? req.user?.userId : undefined;
  if (req.query.mode === "link" && !linkUserId) {
    throw new HttpError(401, "Sign in before linking your GitHub account.");
  }
  const url = await getGitHubAuthorizeUrl({
    next: req.query.next,
    req,
    linkUserId,
  });
  res.redirect(302, url);
});

export const githubAuthCallback = asyncHandler(async (req, res) => {
  const frontendOrigin = getPrimaryOrigin();
  const oauthError = typeof req.query.error_description === "string"
    ? req.query.error_description
    : typeof req.query.error === "string"
      ? "GitHub authentication was cancelled."
      : null;

  if (oauthError) {
    res.redirect(302, `${frontendOrigin}/login?authError=${encodeURIComponent(oauthError)}`);
    return;
  }

  const code = typeof req.query.code === "string" ? req.query.code : "";
  const state = typeof req.query.state === "string" ? req.query.state : "";
  if (!code || !state) {
    res.redirect(302, `${frontendOrigin}/login?authError=${encodeURIComponent("Missing GitHub authorization parameters.")}`);
    return;
  }

  try {
    const result = await handleGitHubOAuthCallback({
      code,
      state,
      req,
      meta: extractRequestMeta(req),
    });
    if (result.token) {
      setSessionCookie(res, result.token);
    }
    const separator = result.redirectPath.includes("?") ? "&" : "?";
    const destination = result.isNew
      ? `${frontendOrigin}${result.redirectPath}${separator}welcome=1`
      : `${frontendOrigin}${result.redirectPath}`;
    res.redirect(302, destination);
  } catch (err) {
    const msg = err instanceof Error ? err.message : "GitHub authentication failed.";
    res.redirect(302, `${frontendOrigin}/login?authError=${encodeURIComponent(msg)}`);
  }
});

export const logout = asyncHandler(async (req, res) => {
  if (req.user?.jti && req.user.userId) {
    await sessionService.revokeSession(req.user.jti, req.user.userId);
  }
  clearSessionCookie(res);
  res.json({ success: true, message: "Logged out successfully" });
});

export const logoutAll = asyncHandler(async (req, res) => {
  await sessionService.revokeAllUserSessions(req.user!.userId);
  clearSessionCookie(res);
  res.json({ success: true, message: "Signed out of all devices." });
});

export const listSessions = asyncHandler(async (req, res) => {
  const sessions = await sessionService.listUserSessions(req.user!.userId, req.user?.jti);
  res.json({ sessions });
});

export const revokeSingleSession = asyncHandler(async (req, res) => {
  const sessionId = String(req.params.sessionId || "").trim();
  if (!sessionId) throw new HttpError(400, "Session ID is required");

  const revoked = await sessionService.revokeSession(sessionId, req.user!.userId);
  if (!revoked) throw new HttpError(404, "Active session not found");

  if (req.user?.jti === sessionId) {
    clearSessionCookie(res);
  }

  res.json({ success: true, revokedCurrent: req.user?.jti === sessionId });
});

export const getMe = asyncHandler(async (req, res) => {
  const user = await getUserProfile(req.user!.userId);
  res.json({ user: formatAuthUser(user) });
});

export const changeUsername = asyncHandler(async (req, res) => {
  const user = await updateUsername(req.user!.userId, req.body?.username);
  res.json({ username: user.username });
});

export const editProfile = asyncHandler(async (req, res) => {
  const user = await updateUserProfile(req.user!.userId, req.body ?? {});
  res.json({ user: formatAuthUser(user) });
});

export const linkGoogleAccount = asyncHandler(async (req, res) => {
  const credential = req.body?.credential;
  if (typeof credential !== "string" || !credential) {
    throw new HttpError(400, "Google credential is required");
  }
  const user = await linkGoogleToAccount(req.user!.userId, credential);
  res.json({ user: formatAuthUser(user) });
});

export const unlinkAuthProvider = asyncHandler(async (req, res) => {
  const rawProvider = Array.isArray(req.params.provider) ? req.params.provider[0] : req.params.provider;
  if (rawProvider !== "google" && rawProvider !== "github") {
    throw new HttpError(400, "Unsupported sign-in provider");
  }
  const user = await unlinkProviderFromAccount(req.user!.userId, rawProvider);
  res.json({ user: formatAuthUser(user) });
});

export const exportMyData = asyncHandler(async (req, res) => {
  const data = await exportUserData(req.user!.userId);
  res.setHeader("Content-Disposition", 'attachment; filename="buildscape-account-export.json"');
  res.json(data);
});

export const deleteMyAccount = asyncHandler(async (req, res) => {
  await deleteUserAccount(req.user!.userId, req.body?.confirmation);
  clearSessionCookie(res);
  res.json({ success: true, message: "Your account and personal data have been permanently deleted." });
});
