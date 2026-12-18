import { Router } from "express";
import {
  listProjects,
  getProject,
  getProjectPhaseContent,
  enrollProject,
  completePhase,
  verifyPhase,
  uncompletePhase,
  getProgress,
  clearProgress,
  setCurrentPhase,
  getPhaseNote,
  exportProjectNotes,
  savePhaseNote,
  reportPhaseIssue,
  getMyIssues,
  getEnrolledProjects,
  createProject,
  updateProject,
  deleteProject,
  toggleTaskProgress,
  getPublicStats,
  toggleSaveProject,
  getMySavedProjects,
} from "../controllers/projects.controller";
import { authenticate } from "../middleware/authenticate";
import { requireAdmin } from "../middleware/authorize";
import {
  adminWriteLimiter,
  contentWriteLimiter,
  interactionWriteLimiter,
} from "../middleware/rateLimiter";

const router = Router();

// User enrolled & saved projects (must be before /:slug)
router.get("/my/enrolled", authenticate, getEnrolledProjects);
router.get("/my/saved", authenticate, getMySavedProjects);
router.get("/my/issues", authenticate, getMyIssues);

// Public stats (must be before /:slug)
router.get("/stats/public", getPublicStats);

// Public project browsing
router.get("/", listProjects);
router.get("/:slug", getProject);
router.get("/:slug/phases/:phaseId", getProjectPhaseContent);

// Project management: requires admin privileges
router.post("/", authenticate, requireAdmin, adminWriteLimiter, createProject);
router.put("/:slug", authenticate, requireAdmin, adminWriteLimiter, updateProject);
router.delete("/:slug", authenticate, requireAdmin, adminWriteLimiter, deleteProject);

// Protected student actions
router.post("/:slug/enroll", authenticate, interactionWriteLimiter, enrollProject);
router.post("/:slug/save", authenticate, interactionWriteLimiter, toggleSaveProject);
router.post("/:slug/phases/:phaseId/complete", authenticate, interactionWriteLimiter, completePhase);
router.post("/:slug/phases/:phaseId/verify", authenticate, contentWriteLimiter, verifyPhase);
router.delete("/:slug/phases/:phaseId/complete", authenticate, interactionWriteLimiter, uncompletePhase);
router.post("/:slug/phases/:phaseId/tasks/:taskId/toggle", authenticate, interactionWriteLimiter, toggleTaskProgress);
router.get("/:slug/notes/export", authenticate, exportProjectNotes);
router.get("/:slug/phases/:phaseId/note", authenticate, getPhaseNote);
router.put("/:slug/phases/:phaseId/note", authenticate, interactionWriteLimiter, savePhaseNote);
router.post("/:slug/phases/:phaseId/issues", authenticate, contentWriteLimiter, reportPhaseIssue);
router.get("/:slug/progress", authenticate, getProgress);
router.put("/:slug/progress/active-phase", authenticate, interactionWriteLimiter, setCurrentPhase);
router.delete("/:slug/progress", authenticate, interactionWriteLimiter, clearProgress);

export default router;
