import type { ClientSession, Types } from "mongoose";
import { Project, type IProject } from "../models/Project";
import { ProjectPhaseContent } from "../models/ProjectPhaseContent";
import { HttpError } from "../services/httpError";

// Project persistence operations.
export const projectRepository = {
  list: () => Project.find({ isPublished: true }).select("-phases.content").sort({ createdAt: -1 }).lean(),
  listAll: () => Project.find().select("-phases.content").sort({ createdAt: -1 }).lean(),
  findBySlug: (slug: string) =>
    Project.findOne({ slug, isPublished: true }).select("-phases.content").lean(),
  findBySlugAnyStatus: (slug: string) => Project.findOne({ slug }).lean(),
  findMetadataBySlug: (slug: string) =>
    Project.findOne({ slug, isPublished: true })
      .select("_id slug title deliverable phases.id phases.orderIndex phases.title phases.tasks.id")
      .lean(),

  async findPhaseContent(slug: string, phaseId: string): Promise<string | null> {
    const project = await Project.findOne({ slug, isPublished: true, "phases.id": phaseId })
      .select("_id phases.id phases.content")
      .lean();
    if (!project) return null;

    const splitDoc = await ProjectPhaseContent.findOne({ projectSlug: slug, phaseId })
      .select("content")
      .lean();
    if (splitDoc?.content) return splitDoc.content;

    const legacyPhase = project.phases?.find((p) => p.id === phaseId);
    return legacyPhase?.content ?? "";
  },

  findAllPhaseContents: (projectId: Types.ObjectId) =>
    ProjectPhaseContent.find({ projectId }).select("phaseId content").lean(),

  async upsertPhaseContents(
    projectId: Types.ObjectId,
    projectSlug: string,
    phases: Array<{ id: string; content?: string }>,
    session?: ClientSession
  ): Promise<void> {
    if (phases.length === 0) return;
    await ProjectPhaseContent.bulkWrite(
      phases.map((phase) => ({
        updateOne: {
          filter: { projectId, phaseId: phase.id },
          update: {
            $set: {
              projectId,
              projectSlug,
              phaseId: phase.id,
              content: phase.content ?? "",
            },
          },
          upsert: true,
        },
      })),
      { session }
    );
  },

  async deleteRemovedPhaseContents(
    projectId: Types.ObjectId,
    retainedPhaseIds: string[],
    session?: ClientSession
  ): Promise<void> {
    await ProjectPhaseContent.deleteMany(
      { projectId, phaseId: { $nin: retainedPhaseIds } },
      { session }
    );
  },

  async deleteAllPhaseContents(projectId: Types.ObjectId, session?: ClientSession): Promise<void> {
    await ProjectPhaseContent.deleteMany({ projectId }, { session });
  },

  create: async (values: Partial<IProject>, session?: ClientSession) => {
    const [doc] = await Project.create([values], { session });
    return doc.toObject();
  },

  updateBySlug: async (slug: string, values: Partial<IProject>, session?: ClientSession) => {
    const project = await Project.findOneAndUpdate(
      { slug },
      { $set: values },
      {
        returnDocument: "after",
        runValidators: true,
        session,
      }
    )
      .select("-phases.content")
      .lean();
    if (!project) throw new HttpError(404, "Project not found");
    return project;
  },

  deleteBySlug: (slug: string, session?: ClientSession) =>
    Project.findOneAndDelete({ slug }, { session }).lean(),
};
