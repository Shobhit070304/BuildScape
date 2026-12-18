import { asyncHandler } from "../middleware/asyncHandler";
import { projectsService } from "../services/projects.service";
import { feedbackService } from "../services/feedback.service";
import { User } from "../models/User";
import { Project } from "../models/Project";
import { UserProjectEnrollment } from "../models/UserProjectEnrollment";
import { cacheAside, cacheKeys } from "../services/cache.service";
import { HttpError } from "../services/httpError";

// Keep HTTP parsing and response formatting in controllers.
export const getPublicStats = asyncHandler(async (_req, res) => {
  const stats = await cacheAside(
    cacheKeys.statsPublic,
    async () => {
      const [totalUsers, totalProjects, totalEnrollments, completedEnrollments] = await Promise.all([
        User.countDocuments(),
        Project.countDocuments({ isPublished: true }),
        UserProjectEnrollment.countDocuments(),
        UserProjectEnrollment.countDocuments({ completedAt: { $ne: null } }),
      ]);
      return {
        totalUsers,
        totalProjects,
        totalEnrollments,
        completedEnrollments,
      };
    },
    120 // 2 minutes cache
  );

  res.setHeader("Cache-Control", "public, max-age=60, stale-while-revalidate=120");
  res.json({ stats });
});

export const listProjects = asyncHandler(async (req, res) => {
  const projects = await projectsService.list();
  const slugsParam = typeof req.query.slugs === "string" ? req.query.slugs.trim() : "";
  const filtered = slugsParam
    ? (() => {
        const wanted = slugsParam.split(",").map((s) => s.trim()).filter(Boolean);
        const bySlug = new Map(projects.map((p) => [p.slug, p]));
        return wanted.map((s) => bySlug.get(s)).filter((p): p is NonNullable<typeof p> => Boolean(p));
      })()
    : projects;

  res.setHeader("Cache-Control", "public, max-age=60, stale-while-revalidate=300");
  res.json({ projects: filtered });
});

export const getProject = asyncHandler(async (req, res) => {
  const project = await projectsService.getBySlug(String(req.params.slug));
  res.setHeader("Cache-Control", "public, max-age=60, stale-while-revalidate=300");
  res.json({ project });
});

export const getProjectPhaseContent = asyncHandler(async (req, res) => {
  const content = await projectsService.getPhaseContent(
    String(req.params.slug),
    String(req.params.phaseId)
  );
  res.setHeader("Cache-Control", "public, max-age=60, stale-while-revalidate=300");
  res.json({ phaseId: String(req.params.phaseId), content });
});

export const enrollProject = asyncHandler(async (req, res) => {
  const enrollment = await projectsService.enroll(req.user!.userId, String(req.params.slug));
  res.json({ enrollment });
});

export const completePhase = asyncHandler(async (req, res) => {
  const progress = await projectsService.completePhase(req.user!.userId, String(req.params.slug), String(req.params.phaseId));
  res.json({ success: true, ...progress });
});

export const verifyPhase = asyncHandler(async (req, res) => {
  const result = await projectsService.verifyPhase(
    req.user!.userId,
    String(req.params.slug),
    String(req.params.phaseId),
    req.body
  );
  res.json({ success: true, ...result });
});

export const uncompletePhase = asyncHandler(async (req, res) => {
  const progress = await projectsService.uncompletePhase(req.user!.userId, String(req.params.slug), String(req.params.phaseId));
  res.json({ success: true, ...progress });
});

export const getProgress = asyncHandler(async (req, res) => {
  res.json({ ...await projectsService.getProgress(req.user!.userId, String(req.params.slug)) });
});

export const clearProgress = asyncHandler(async (req, res) => {
  await projectsService.clearProgress(req.user!.userId, String(req.params.slug));
  res.json({ success: true });
});

export const setCurrentPhase = asyncHandler(async (req, res) => {
  const currentPhaseIndex = await projectsService.setCurrentPhase(
    req.user!.userId, String(req.params.slug), String(req.body?.phaseId ?? "")
  );
  res.json({ success: true, currentPhaseIndex });
});

export const getPhaseNote = asyncHandler(async (req, res) => {
  const content = await feedbackService.getNote(req.user!.userId, String(req.params.slug), String(req.params.phaseId));
  res.json({ content });
});

export const exportProjectNotes = asyncHandler(async (req, res) => {
  const result = await feedbackService.exportProjectNotes(req.user!.userId, String(req.params.slug));
  res.json(result);
});

export const savePhaseNote = asyncHandler(async (req, res) => {
  const content = await feedbackService.saveNote(req.user!.userId, String(req.params.slug), String(req.params.phaseId), req.body?.content);
  res.json({ success: true, content });
});

export const reportPhaseIssue = asyncHandler(async (req, res) => {
  const issue = await feedbackService.reportIssue(req.user!.userId, String(req.params.slug), String(req.params.phaseId), req.body);
  res.status(201).json({ success: true, issue });
});

export const getMyIssues = asyncHandler(async (req, res) => {
  const issues = await feedbackService.listUserIssues(req.user!.userId);
  res.json({ issues });
});

export const getEnrolledProjects = asyncHandler(async (req, res) => {
  res.json({ enrollments: await projectsService.getEnrolled(req.user!.userId) });
});

export const createProject = asyncHandler(async (req, res) => {
  const project = await projectsService.create(req.body);
  res.status(201).json({ success: true, project });
});

export const updateProject = asyncHandler(async (req, res) => {
  const project = await projectsService.update(String(req.params.slug), req.body);
  res.json({ success: true, project });
});

export const deleteProject = asyncHandler(async (req, res) => {
  const project = await projectsService.delete(String(req.params.slug));
  res.json({ success: true, message: `Project “${project.title}” and its learner data were deleted` });
});

export const toggleTaskProgress = asyncHandler(async (req, res) => {
  const { slug, phaseId, taskId } = req.params;
  const { completed } = req.body ?? {};
  const result = await projectsService.toggleTaskProgress(
    req.user!.userId,
    String(slug),
    String(phaseId),
    String(taskId),
    typeof completed === "boolean" ? completed : undefined
  );
  res.json(result);
});

export const toggleSaveProject = asyncHandler(async (req, res) => {
  const userId = req.user!.userId;
  const { slug } = req.params;
  const cleanSlug = String(slug).trim().toLowerCase();

  // Validate that project actually exists and is published before saving
  const projectExists = await Project.exists({ slug: cleanSlug, isPublished: true });
  if (!projectExists) {
    throw new HttpError(404, "Project not found");
  }

  const user = await User.findById(userId).select("savedProjects").lean();
  if (!user) {
    throw new HttpError(404, "User not found");
  }

  const alreadySaved = (user.savedProjects || []).includes(cleanSlug);
  const updatedUser = await User.findByIdAndUpdate(
    userId,
    alreadySaved
      ? { $pull: { savedProjects: cleanSlug } }
      : { $addToSet: { savedProjects: cleanSlug } },
    { returnDocument: "after" }
  )
    .select("savedProjects")
    .lean();

  res.json({
    saved: !alreadySaved,
    savedProjects: updatedUser?.savedProjects || [],
  });
});

export const getMySavedProjects = asyncHandler(async (req, res) => {
  const userId = req.user!.userId;
  const user = await User.findById(userId).select("savedProjects").lean();
  const savedSlugs = user?.savedProjects || [];

  if (savedSlugs.length === 0) {
    res.json({
      savedProjects: [],
      projects: [],
    });
    return;
  }

  const projects = await Project.find({ slug: { $in: savedSlugs }, isPublished: true })
    .select("title slug track difficulty estimatedHours techStack tagline category")
    .lean();

  res.json({
    savedProjects: savedSlugs,
    projects,
  });
});
