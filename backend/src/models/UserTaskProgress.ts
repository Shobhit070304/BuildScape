import mongoose, { Schema } from "mongoose";

export interface IUserTaskProgress {
  userId: mongoose.Types.ObjectId;
  projectId: mongoose.Types.ObjectId;
  phaseId: string; // matches IPhase.id
  completedAt: Date;
  verifiedAt?: Date;
  verificationNote?: string;
}

const TaskProgressSchema = new Schema<IUserTaskProgress>(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    projectId: { type: Schema.Types.ObjectId, ref: "Project", required: true },
    phaseId: { type: String, required: true },
    completedAt: { type: Date, default: Date.now },
    verifiedAt: { type: Date },
    verificationNote: { type: String, maxlength: 1500 },
  },
  { timestamps: false }
);

// One completion record per user-project-phase
TaskProgressSchema.index(
  { userId: 1, projectId: 1, phaseId: 1 },
  { unique: true }
);
TaskProgressSchema.index({ projectId: 1, phaseId: 1 });

export const UserTaskProgress = mongoose.model<IUserTaskProgress>(
  "UserTaskProgress",
  TaskProgressSchema
);
