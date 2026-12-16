import { asyncHandler } from "../middleware/asyncHandler";
import { ProductEvent, PRODUCT_EVENT_NAMES } from "../models/ProductEvent";
import { HttpError } from "../services/httpError";

// Server-emitted events ("signup", "project_enrolled") cannot be triggered directly by public clients.
const CLIENT_ALLOWED_EVENTS = new Set<string>([
  "sample_opened",
  "sample_task_completed",
  "sample_tour_completed",
  "phase_completed",
]);

export const recordProductEvent = asyncHandler(async (req, res) => {
  const { name, projectSlug } = req.body ?? {};
  if (typeof name !== "string" || !CLIENT_ALLOWED_EVENTS.has(name)) {
    throw new HttpError(400, "Unsupported event");
  }
  const safeSlug = typeof projectSlug === "string" && /^[a-z0-9-]{1,120}$/.test(projectSlug)
    ? projectSlug
    : undefined;
  await ProductEvent.create({ name: name as (typeof PRODUCT_EVENT_NAMES)[number], projectSlug: safeSlug });
  res.status(202).json({ accepted: true });
});

export const getProductAnalytics = asyncHandler(async (_req, res) => {
  const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
  const events = await ProductEvent.aggregate([
    { $match: { createdAt: { $gte: since } } },
    { $group: { _id: { name: "$name", projectSlug: { $ifNull: ["$projectSlug", ""] } }, count: { $sum: 1 } } },
    { $sort: { "_id.name": 1, count: -1 } },
  ]);
  res.json({ windowDays: 30, events: events.map(({ _id, count }) => ({ name: _id.name, projectSlug: _id.projectSlug || undefined, count })) });
});
