import type { ClientSession } from "mongoose";
import { Project, IProject } from "../models/Project";
import { HttpError } from "../services/httpError";

// Project persistence operations.
export const projectRepository = {
  list: () => Project.find().select("-phases.content").sort({ createdAt: -1 }).lean(),
  findBySlug: (slug: string) => Project.findOne({ slug }).lean(),
  findPhasesBySlug: (slug: string) => Project.findOne({ slug }, { phases: 1 }).lean(),
  findMetadataBySlug: (slug: string) =>
    Project.findOne({ slug })
      .select("_id slug title phases.id phases.title phases.tasks.id")
      .lean(),
  create: (values: Partial<IProject>) => Project.create(values),
  updateBySlug: async (slug: string, values: Partial<IProject>) => {
    const project = await Project.findOneAndUpdate({ slug }, { $set: values }, {
      returnDocument: "after",
      runValidators: true,
    });
    if (!project) throw new HttpError(404, "Project not found");
    return project;
  },
  deleteBySlug: (slug: string, session?: ClientSession) =>
    Project.findOneAndDelete({ slug }, { session }),
};
