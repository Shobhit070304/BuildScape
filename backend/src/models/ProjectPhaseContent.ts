import mongoose, { Schema, type Types } from "mongoose";

export interface IProjectPhaseContent {
  projectId: Types.ObjectId;
  projectSlug: string;
  phaseId: string;
  content: string;
  updatedAt?: Date;
}

const ProjectPhaseContentSchema = new Schema<IProjectPhaseContent>(
  {
    projectId: { type: Schema.Types.ObjectId, ref: "Project", required: true },
    projectSlug: { type: String, required: true },
    phaseId: { type: String, required: true },
    content: { type: String, required: true },
  },
  { timestamps: true }
);

ProjectPhaseContentSchema.index({ projectId: 1, phaseId: 1 }, { unique: true });
ProjectPhaseContentSchema.index({ projectSlug: 1, phaseId: 1 }, { unique: true });

export const ProjectPhaseContent = mongoose.model<IProjectPhaseContent>(
  "ProjectPhaseContent",
  ProjectPhaseContentSchema
);
