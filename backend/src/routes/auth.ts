import { Router } from "express";
import {
  getProviders,
  googleAuth,
  githubAuthStart,
  githubAuthCallback,
  getMe,
  logout,
  logoutAll,
  listSessions,
  revokeSingleSession,
  changeUsername,
  editProfile,
  linkGoogleAccount,
  unlinkAuthProvider,
  exportMyData,
  deleteMyAccount,
} from "../controllers/auth.controller";
import { authenticate, optionalAuthenticate } from "../middleware/authenticate";
import { authWriteLimiter, sensitiveAccountLimiter } from "../middleware/rateLimiter";

const router = Router();

// Public provider capabilities & OAuth flows
router.get("/providers", getProviders);
router.post("/google", authWriteLimiter, googleAuth);
router.post("/google/link", authenticate, sensitiveAccountLimiter, linkGoogleAccount);
router.delete("/providers/:provider", authenticate, sensitiveAccountLimiter, unlinkAuthProvider);
router.get("/github", authWriteLimiter, optionalAuthenticate, githubAuthStart);
router.get("/github/callback", authWriteLimiter, githubAuthCallback);

// Session lifecycle (optionalAuthenticate ensures logout revokes the active jti if present)
router.post("/logout", authWriteLimiter, optionalAuthenticate, logout);
router.post("/logout-all", authenticate, sensitiveAccountLimiter, logoutAll);
router.get("/sessions", authenticate, listSessions);
router.delete("/sessions/:sessionId", authenticate, sensitiveAccountLimiter, revokeSingleSession);

// Account profile, data export, and permanent deletion
router.get("/me", authenticate, getMe);
router.put("/username", authenticate, sensitiveAccountLimiter, changeUsername);
router.put("/profile", authenticate, sensitiveAccountLimiter, editProfile);
router.get("/export", authenticate, sensitiveAccountLimiter, exportMyData);
router.delete("/account", authenticate, sensitiveAccountLimiter, deleteMyAccount);

export default router;
