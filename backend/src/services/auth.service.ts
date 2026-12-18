import { randomUUID } from "node:crypto";
import type { Request } from "express";
import { OAuth2Client } from "google-auth-library";
import jwt from "jsonwebtoken";
import { Types } from "mongoose";
import { runWithOptionalTransaction } from "../config/db";
import { env } from "../config/env";
import { getRedisClient } from "../config/redis";
import { CurriculumIssue } from "../models/CurriculumIssue";
import { Discussion } from "../models/Discussion";
import { DiscussionComment } from "../models/DiscussionComment";
import { Notification } from "../models/Notification";
import { ProductEvent } from "../models/ProductEvent";
import { Review } from "../models/Review";
import { User, type IUser } from "../models/User";
import { UserMilestoneTaskProgress } from "../models/UserMilestoneTaskProgress";
import { UserPhaseNote } from "../models/UserPhaseNote";
import { UserProjectEnrollment } from "../models/UserProjectEnrollment";
import { UserSession, type AuthProvider } from "../models/UserSession";
import { UserTaskProgress } from "../models/UserTaskProgress";
import { generateUniqueUsername, userRepository } from "../repositories/users.repository";
import { clearAllUserAssistantHistory } from "./assistant.service";
import {
  invalidateProjectCountsCache,
  invalidateReviewsCache,
  invalidateStatsCache,
} from "./cache.service";
import { emailService } from "./email.service";
import { HttpError } from "./httpError";
import { jobQueueService } from "./jobQueue.service";
import { notificationService } from "./notification.service";
import { SESSION_TTL_SECONDS, sessionService } from "./session.service";

const googleClient = new OAuth2Client(env.GOOGLE_CLIENT_ID);
const OAUTH_STATE_PREFIX = "buildscape:v1:oauth:state:";
const DEV_OAUTH_STATE_NONCES = new Map<string, number>();

function storeDevOAuthNonce(nonce: string): void {
  const now = Date.now();
  for (const [key, expiresAt] of DEV_OAUTH_STATE_NONCES.entries()) {
    if (expiresAt <= now) DEV_OAUTH_STATE_NONCES.delete(key);
  }
  DEV_OAUTH_STATE_NONCES.set(nonce, now + 600_000);
}

function consumeDevOAuthNonce(nonce: string): boolean {
  const expiresAt = DEV_OAUTH_STATE_NONCES.get(nonce);
  DEV_OAUTH_STATE_NONCES.delete(nonce);
  return Boolean(expiresAt && expiresAt > Date.now());
}

interface GitHubStatePayload {
  nonce: string;
  next: string;
  mode: "login" | "link";
  linkUserId?: string;
}

interface GitHubUserResponse {
  id: number;
  login: string;
  name?: string | null;
  avatar_url?: string | null;
  html_url?: string | null;
  bio?: string | null;
  location?: string | null;
}

interface GitHubEmailItem {
  email: string;
  primary: boolean;
  verified: boolean;
}

export function sanitizeNextPath(rawNext: unknown): string {
  if (typeof rawNext !== "string") return "/profile";
  const trimmed = rawNext.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//") || trimmed.includes("\\")) {
    return "/profile";
  }
  return trimmed.slice(0, 200);
}

function resolveGitHubCallbackUrl(req: Request): string {
  if (env.GITHUB_CALLBACK_URL) return env.GITHUB_CALLBACK_URL;
  const rawHost = req.get("host")?.trim() ?? "";
  const safeHost = /^[a-zA-Z0-9.-]+(?::\d{1,5})?$/.test(rawHost)
    ? rawHost
    : `localhost:${env.PORT}`;
  const protocol = req.protocol === "https" ? "https" : "http";
  return `${protocol}://${safeHost}/api/auth/github/callback`;
}

export function formatAuthUser(user: IUser & { _id: Types.ObjectId }) {
  const authProviders: AuthProvider[] = [];
  if (user.googleId) authProviders.push("google");
  if (user.githubId) authProviders.push("github");

  return {
    id: user._id.toString(),
    email: user.email,
    name: user.name,
    username: user.username,
    avatar: user.avatar,
    bio: user.bio ?? "",
    location: user.location ?? "",
    githubUrl: user.githubUrl ?? "",
    twitterUrl: user.twitterUrl ?? "",
    portfolioUrl: user.portfolioUrl ?? "",
    linkedinUrl: user.linkedinUrl ?? "",
    skills: user.skills ?? [],
    savedProjects: user.savedProjects ?? [],
    role: user.role,
    emailNotifications: user.emailNotifications !== false,
    authProviders,
    createdAt: user.createdAt,
  };
}

function triggerNewUserOnboarding(user: IUser & { _id: Types.ObjectId }): void {
  void ProductEvent.create({ name: "signup" }).catch(() => undefined);
  void invalidateStatsCache().catch(() => undefined);
  void jobQueueService
    .enqueue(
      "create_notification",
      {
        userId: user._id.toString(),
        type: "welcome",
        title: "Welcome to BuildScape",
        message: "Pick a project guide, open it in your own editor, and track your progress phase by phase.",
        link: "/projects",
      },
      { idempotencyKey: `welcome-notif:${user._id.toString()}` }
    )
    .catch(() => undefined);
  void jobQueueService
    .enqueue(
      "send_welcome_email",
      { to: user.email, name: user.name },
      { idempotencyKey: `welcome-email:${user._id.toString()}` }
    )
    .catch(() => undefined);
}

async function issueSessionToken(
  user: IUser & { _id: Types.ObjectId },
  provider: AuthProvider,
  meta: { userAgent: string; ipAddress: string }
): Promise<string> {
  const sessionId = await sessionService.createSession({
    userId: user._id.toString(),
    provider,
    userAgent: meta.userAgent,
    ipAddress: meta.ipAddress,
  });

  return jwt.sign(
    {
      userId: user._id.toString(),
      email: user.email,
      name: user.name,
      role: user.role ?? "user",
      jti: sessionId,
    },
    env.JWT_SECRET,
    { expiresIn: SESSION_TTL_SECONDS }
  );
}

// Verify Google credentials, persist the user, and issue the app session token.
export async function loginWithGoogle(
  credential: string,
  meta: { userAgent: string; ipAddress: string }
) {
  let ticket;
  try {
    ticket = await googleClient.verifyIdToken({ idToken: credential, audience: env.GOOGLE_CLIENT_ID });
  } catch {
    throw new HttpError(401, "Google authentication failed");
  }
  const payload = ticket.getPayload();
  if (!payload?.sub || !payload.email || payload.email_verified !== true) {
    throw new HttpError(401, "A verified Google account is required");
  }

  const email = payload.email.trim().toLowerCase();
  const isAdmin = Boolean(env.ADMIN_EMAIL && email === env.ADMIN_EMAIL);
  const role: "user" | "admin" = isAdmin ? "admin" : "user";

  const { user, isNew } = await userRepository.upsertGoogleUser({
    googleId: payload.sub,
    email,
    name: payload.name ?? payload.email,
    avatar: payload.picture,
    role,
  });
  if (!user) throw new HttpError(500, "Could not create your account");
  if (isNew) triggerNewUserOnboarding(user);

  const token = await issueSessionToken(user, "google", meta);
  return {
    token,
    user: formatAuthUser(user),
    isNew,
  };
}

export function getAuthProvidersStatus() {
  return {
    google: Boolean(env.GOOGLE_CLIENT_ID),
    github: Boolean(env.GITHUB_CLIENT_ID && env.GITHUB_CLIENT_SECRET),
  };
}

export async function getGitHubAuthorizeUrl(input: {
  next: unknown;
  req: Request;
  linkUserId?: string;
}): Promise<string> {
  if (!env.GITHUB_CLIENT_ID || !env.GITHUB_CLIENT_SECRET) {
    throw new HttpError(503, "GitHub sign-in is not configured on the server yet.");
  }

  const safeNext = sanitizeNextPath(input.next);
  const nonce = randomUUID();
  const redis = getRedisClient();
  if (redis) {
    try {
      await redis.set(`${OAUTH_STATE_PREFIX}${nonce}`, "1", { ex: 600 });
    } catch {
      throw new HttpError(503, "GitHub login is temporarily unavailable. Please retry in a moment.");
    }
  } else {
    storeDevOAuthNonce(nonce);
  }

  const statePayload: GitHubStatePayload = {
    nonce,
    next: safeNext,
    mode: input.linkUserId ? "link" : "login",
    linkUserId: input.linkUserId,
  };
  const state = jwt.sign(statePayload, env.JWT_SECRET, { expiresIn: "10m" });

  const params = new URLSearchParams({
    client_id: env.GITHUB_CLIENT_ID,
    redirect_uri: resolveGitHubCallbackUrl(input.req),
    scope: "read:user user:email",
    state,
  });

  return `https://github.com/login/oauth/authorize?${params.toString()}`;
}

export async function handleGitHubOAuthCallback(input: {
  code: string;
  state: string;
  req: Request;
  meta: { userAgent: string; ipAddress: string };
}) {
  if (!env.GITHUB_CLIENT_ID || !env.GITHUB_CLIENT_SECRET) {
    throw new HttpError(503, "GitHub sign-in is not configured.");
  }

  let parsedState: GitHubStatePayload;
  try {
    parsedState = jwt.verify(input.state, env.JWT_SECRET) as GitHubStatePayload;
  } catch {
    throw new HttpError(400, "Invalid or expired GitHub login state. Please try again.");
  }

  if (!parsedState?.nonce) {
    throw new HttpError(400, "Invalid OAuth state.");
  }

  const redis = getRedisClient();
  if (redis) {
    const key = `${OAUTH_STATE_PREFIX}${parsedState.nonce}`;
    const deleted = await redis.del(key).catch(() => 0);
    if (!deleted) {
      throw new HttpError(400, "This GitHub login session has expired or was already used.");
    }
  } else if (!consumeDevOAuthNonce(parsedState.nonce)) {
    throw new HttpError(400, "This GitHub login session has expired or was already used.");
  }

  const tokenRes = await fetch("https://github.com/login/oauth/access_token", {
    method: "POST",
    signal: AbortSignal.timeout(8_000),
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      client_id: env.GITHUB_CLIENT_ID,
      client_secret: env.GITHUB_CLIENT_SECRET,
      code: input.code,
      redirect_uri: resolveGitHubCallbackUrl(input.req),
    }),
  });

  if (!tokenRes.ok) {
    throw new HttpError(502, "Failed to exchange GitHub authorization code.");
  }

  const tokenData = (await tokenRes.json()) as { access_token?: string; error_description?: string };
  if (!tokenData.access_token) {
    throw new HttpError(401, tokenData.error_description || "GitHub authorization was denied.");
  }

  const ghHeaders = {
    Authorization: `Bearer ${tokenData.access_token}`,
    Accept: "application/vnd.github+json",
    "User-Agent": "BuildScape-Auth",
  };

  const [ghUserRes, ghEmailsRes] = await Promise.all([
    fetch("https://api.github.com/user", { headers: ghHeaders, signal: AbortSignal.timeout(8_000) }),
    fetch("https://api.github.com/user/emails", { headers: ghHeaders, signal: AbortSignal.timeout(8_000) }),
  ]);

  if (!ghUserRes.ok || !ghEmailsRes.ok) {
    throw new HttpError(502, "Could not fetch your GitHub account details.");
  }

  const ghUser = (await ghUserRes.json()) as GitHubUserResponse;
  const ghEmails = (await ghEmailsRes.json()) as GitHubEmailItem[];

  const verifiedEmail =
    ghEmails.find((e) => e.primary && e.verified)?.email ??
    ghEmails.find((e) => e.verified)?.email;

  if (!ghUser?.id || !verifiedEmail) {
    throw new HttpError(401, "A GitHub account with a verified email address is required.");
  }

  const email = verifiedEmail.trim().toLowerCase();
  const isAdmin = Boolean(env.ADMIN_EMAIL && email === env.ADMIN_EMAIL);
  const role: "user" | "admin" = isAdmin ? "admin" : "user";

  const result = await userRepository.upsertGithubUser({
    githubId: String(ghUser.id),
    email,
    name: (ghUser.name || ghUser.login || email.split("@")[0]).trim().slice(0, 50),
    avatar: ghUser.avatar_url ?? undefined,
    githubUrl: ghUser.html_url ?? undefined,
    bio: ghUser.bio ?? undefined,
    location: ghUser.location ?? undefined,
    role,
    linkUserId: parsedState.mode === "link" ? parsedState.linkUserId : undefined,
  });

  if (result.conflict) {
    throw new HttpError(409, "That GitHub account is already linked to another BuildScape user.");
  }
  if (!result.user) {
    throw new HttpError(500, "Could not sign in with GitHub.");
  }
  if (result.isNew) {
    triggerNewUserOnboarding(result.user);
  }

  const nextPath = sanitizeNextPath(parsedState.next);
  if (parsedState.mode === "link") {
    return {
      token: null,
      redirectPath: nextPath,
      isNew: false,
    };
  }

  const token = await issueSessionToken(result.user, "github", input.meta);
  return {
    token,
    redirectPath: nextPath,
    isNew: result.isNew,
  };
}

// Load the profile represented by an authenticated session.
export async function getUserProfile(userId: string) {
  const user = await userRepository.findById(userId);
  if (!user) throw new HttpError(404, "User not found");
  if (!user.username) {
    const uniqueHandle = await generateUniqueUsername(user.name, user.email);
    const updated = await userRepository.updateUsername(userId, uniqueHandle).catch(() => null);
    if (updated) return updated;
    return { ...user, username: uniqueHandle };
  }
  return user;
}

export async function linkGoogleToAccount(userId: string, credential: string) {
  if (!env.GOOGLE_CLIENT_ID) {
    throw new HttpError(503, "Google sign-in is not configured on the server.");
  }
  let ticket;
  try {
    ticket = await googleClient.verifyIdToken({ idToken: credential, audience: env.GOOGLE_CLIENT_ID });
  } catch {
    throw new HttpError(401, "Google verification failed");
  }
  const payload = ticket.getPayload();
  if (!payload?.sub || payload.email_verified !== true) {
    throw new HttpError(401, "A verified Google account is required");
  }
  const result = await userRepository.linkGoogleAccount(userId, {
    googleId: payload.sub,
    avatar: payload.picture,
  });
  if (result.conflict) {
    throw new HttpError(409, "That Google account is already linked to another BuildScape account.");
  }
  if (!result.user) throw new HttpError(404, "User not found");
  return result.user;
}

export async function unlinkProviderFromAccount(userId: string, provider: "google" | "github") {
  const result = await userRepository.unlinkProvider(userId, provider);
  if (result.status === "not_found") throw new HttpError(404, "User not found");
  if (result.status === "not_linked") {
    throw new HttpError(400, `Your account is not linked to ${provider === "google" ? "Google" : "GitHub"}.`);
  }
  if (result.status === "last_provider") {
    throw new HttpError(400, "Keep at least one sign-in method connected so you don't lose access.");
  }
  if (!result.user) throw new HttpError(500, "Could not update sign-in methods");
  return result.user;
}

export async function updateUsername(userId: string, requestedUsername: unknown) {
  if (typeof requestedUsername !== "string") {
    throw new HttpError(400, "Username is required");
  }

  const username = requestedUsername.trim().toLowerCase();
  if (username.length < 3 || username.length > 24 || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(username)) {
    throw new HttpError(400, "Use 3–24 lowercase letters or numbers, with single hyphens between words");
  }

  const existing = await userRepository.findByUsername(username);
  if (existing && existing._id.toString() !== userId) {
    throw new HttpError(409, "That username is already taken");
  }

  try {
    const user = await userRepository.updateUsername(userId, username);
    if (!user) throw new HttpError(404, "User not found");
    return user;
  } catch (error) {
    if ((error as { code?: number }).code === 11000) {
      throw new HttpError(409, "That username is already taken");
    }
    throw error;
  }
}

export async function updateUserProfile(
  userId: string,
  data: {
    name?: string;
    bio?: string;
    location?: string;
    githubUrl?: string;
    twitterUrl?: string;
    portfolioUrl?: string;
    linkedinUrl?: string;
    skills?: string[];
    emailNotifications?: boolean;
  }
) {
  const cleanData: Record<string, unknown> = {};

  if (typeof data.name === "string") {
    const name = data.name.trim();
    if (name.length < 2 || name.length > 50) {
      throw new HttpError(400, "Name must be between 2 and 50 characters");
    }
    cleanData.name = name;
  }

  if (typeof data.bio === "string") {
    cleanData.bio = data.bio.trim().slice(0, 300);
  }

  if (typeof data.location === "string") {
    cleanData.location = data.location.trim().slice(0, 100);
  }

  const sanitizeSocialUrl = (raw: string, label: string): string => {
    const trimmed = raw.trim().slice(0, 200);
    if (!trimmed) return "";
    let parsed: URL;
    try {
      parsed = new URL(trimmed);
    } catch {
      throw new HttpError(400, `${label} must be a valid URL starting with https:// or http://`);
    }
    if (!["https:", "http:"].includes(parsed.protocol)) {
      throw new HttpError(400, `${label} must start with https:// or http://`);
    }
    return parsed.toString().slice(0, 200);
  };

  if (typeof data.githubUrl === "string") {
    cleanData.githubUrl = sanitizeSocialUrl(data.githubUrl, "GitHub URL");
  }

  if (typeof data.twitterUrl === "string") {
    cleanData.twitterUrl = sanitizeSocialUrl(data.twitterUrl, "X / Twitter URL");
  }

  if (typeof data.portfolioUrl === "string") {
    cleanData.portfolioUrl = sanitizeSocialUrl(data.portfolioUrl, "Portfolio URL");
  }

  if (typeof data.linkedinUrl === "string") {
    cleanData.linkedinUrl = sanitizeSocialUrl(data.linkedinUrl, "LinkedIn URL");
  }

  if (Array.isArray(data.skills)) {
    cleanData.skills = data.skills
      .filter((s): s is string => typeof s === "string" && s.trim().length > 0)
      .map((s) => s.trim().slice(0, 30))
      .slice(0, 20);
  }

  if (typeof data.emailNotifications === "boolean") {
    cleanData.emailNotifications = data.emailNotifications;
  }

  const user = await userRepository.updateProfile(userId, cleanData);
  if (!user) throw new HttpError(404, "User not found");
  return user;
}

export async function exportUserData(userId: string) {
  if (!Types.ObjectId.isValid(userId)) throw new HttpError(400, "Invalid user ID");
  const uid = new Types.ObjectId(userId);

  const user = await User.findById(uid).select("-__v -googleId -githubId -tokenValidAfter").lean();
  if (!user) throw new HttpError(404, "User not found");

  const [
    enrollments,
    completedPhases,
    completedTasks,
    notes,
    issues,
    review,
    discussions,
    comments,
    notifications,
    sessions,
  ] = await Promise.all([
    UserProjectEnrollment.find({ userId: uid }).populate("projectId", "slug title track difficulty").lean(),
    UserTaskProgress.find({ userId: uid }).populate("projectId", "slug title").lean(),
    UserMilestoneTaskProgress.find({ userId: uid }).populate("projectId", "slug title").lean(),
    UserPhaseNote.find({ userId: uid }).populate("projectId", "slug title").lean(),
    CurriculumIssue.find({ userId: uid }).populate("projectId", "slug title").lean(),
    Review.findOne({ userId: uid }).lean(),
    Discussion.find({ author: uid }).select("-upvotes").lean(),
    DiscussionComment.find({ author: uid }).select("-upvotes").lean(),
    Notification.find({ userId: uid }).lean(),
    UserSession.find({ userId: uid }).select("provider userAgent ipAddress lastActiveAt revokedAt expiresAt createdAt").lean(),
  ]);

  return {
    exportedAt: new Date().toISOString(),
    account: {
      id: user._id.toString(),
      email: user.email,
      name: user.name,
      username: user.username,
      bio: user.bio,
      location: user.location,
      githubUrl: user.githubUrl,
      twitterUrl: user.twitterUrl,
      portfolioUrl: user.portfolioUrl,
      linkedinUrl: user.linkedinUrl,
      skills: user.skills,
      savedProjects: user.savedProjects,
      role: user.role,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    },
    enrollments,
    completedPhases,
    completedTasks,
    phaseNotes: notes,
    reportedIssues: issues,
    review,
    discussions,
    comments,
    notifications,
    sessions,
  };
}

export async function deleteUserAccount(userId: string, confirmation: unknown): Promise<void> {
  if (confirmation !== "DELETE") {
    throw new HttpError(400, 'Please type "DELETE" to confirm permanent account deletion.');
  }
  if (!Types.ObjectId.isValid(userId)) {
    throw new HttpError(400, "Invalid user ID");
  }

  const uid = new Types.ObjectId(userId);
  const existing = await User.findById(uid).select("_id").lean();
  if (!existing) throw new HttpError(404, "User not found");

  await sessionService.revokeAllUserSessions(userId);

  await runWithOptionalTransaction(async (session) => {
    const sessionOpts = session ? { session } : {};
    const userDiscussions = await Discussion.find({ author: uid }).select("_id").session(session ?? null).lean();
    const userDiscussionIds = userDiscussions.map((d) => d._id);

    if (userDiscussionIds.length > 0) {
      await DiscussionComment.deleteMany({ discussionId: { $in: userDiscussionIds } }, sessionOpts);
      await Discussion.deleteMany({ _id: { $in: userDiscussionIds } }, sessionOpts);
    }

    // Clean up comments made by this user on other discussions.
    const userComments = await DiscussionComment.find({ author: uid })
      .select("_id discussionId isAcceptedSolution")
      .session(session ?? null)
      .lean();

    if (userComments.length > 0) {
      const replyDecrementMap = new Map<string, number>();
      const acceptedCommentIds: Types.ObjectId[] = [];
      for (const comment of userComments) {
        const did = comment.discussionId.toString();
        replyDecrementMap.set(did, (replyDecrementMap.get(did) ?? 0) + 1);
        if (comment.isAcceptedSolution) acceptedCommentIds.push(comment._id);
      }

      for (const [did, dec] of replyDecrementMap.entries()) {
        await Discussion.updateOne(
          { _id: new Types.ObjectId(did) },
          { $inc: { replyCount: -dec } },
          sessionOpts
        );
      }
      if (acceptedCommentIds.length > 0) {
        await Discussion.updateMany(
          { acceptedCommentId: { $in: acceptedCommentIds } },
          { $set: { isResolved: false }, $unset: { acceptedCommentId: 1 } },
          sessionOpts
        );
      }

      await DiscussionComment.deleteMany({ author: uid }, sessionOpts);
    }

    // Remove user's upvotes on remaining discussions & comments.
    await Promise.all([
      Discussion.updateMany({ upvotes: uid }, { $pull: { upvotes: uid }, $inc: { upvoteCount: -1 } }, sessionOpts),
      DiscussionComment.updateMany({ upvotes: uid }, { $pull: { upvotes: uid }, $inc: { upvoteCount: -1 } }, sessionOpts),
      UserProjectEnrollment.deleteMany({ userId: uid }, sessionOpts),
      UserTaskProgress.deleteMany({ userId: uid }, sessionOpts),
      UserMilestoneTaskProgress.deleteMany({ userId: uid }, sessionOpts),
      UserPhaseNote.deleteMany({ userId: uid }, sessionOpts),
      CurriculumIssue.deleteMany({ userId: uid }, sessionOpts),
      Review.deleteMany({ userId: uid }, sessionOpts),
      Notification.deleteMany({ userId: uid }, sessionOpts),
      UserSession.deleteMany({ userId: uid }, sessionOpts),
      User.deleteOne({ _id: uid }, sessionOpts),
    ]);
  });

  await Promise.all([
    invalidateReviewsCache(),
    invalidateProjectCountsCache(),
    invalidateStatsCache(),
    clearAllUserAssistantHistory(userId),
  ]);
}
