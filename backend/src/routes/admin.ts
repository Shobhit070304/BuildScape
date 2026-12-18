import { Router } from "express";
import {
  listCurriculumIssues,
  updateCurriculumIssue,
  getAdminOverview,
  listUsers,
  toggleUserRole,
  listAdminDiscussions,
  deleteAdminDiscussion,
  listAdminProjects,
  getAdminProject,
  getAdminMetrics,
  retryAdminJob,
} from "../controllers/admin.controller";
import { authenticate } from "../middleware/authenticate";
import { requireAdmin } from "../middleware/authorize";
import { adminWriteLimiter } from "../middleware/rateLimiter";
import { getProductAnalytics } from "../controllers/analytics.controller";

const router = Router();
router.use(authenticate, requireAdmin);

router.get("/overview", getAdminOverview);
router.get("/metrics", getAdminMetrics);
router.post("/jobs/:jobId/retry", adminWriteLimiter, retryAdminJob);
router.get("/analytics", getProductAnalytics);
router.get("/projects", listAdminProjects);
router.get("/projects/:slug", getAdminProject);
router.get("/users", listUsers);
router.patch("/users/:userId/role", adminWriteLimiter, toggleUserRole);
router.get("/discussions", listAdminDiscussions);
router.delete("/discussions/:id", adminWriteLimiter, deleteAdminDiscussion);
router.get("/curriculum-issues", listCurriculumIssues);
router.patch("/curriculum-issues/:issueId", adminWriteLimiter, updateCurriculumIssue);

export default router;
