import mongoose, { Schema } from "mongoose";

export interface IUserProjectEnrollment {
  userId: mongoose.Types.ObjectId;
  projectId: mongoose.Types.ObjectId;
  enrolledAt: Date;
  updatedAt?: Date;
  completedAt?: Date;
  currentPhaseIndex: number; // 0-based index of active phase
}

const EnrollmentSchema = new Schema<IUserProjectEnrollment>(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    projectId: { type: Schema.Types.ObjectId, ref: "Project", required: true },
    completedAt: { type: Date },
    currentPhaseIndex: { type: Number, default: 0 },
  },
  { timestamps: { createdAt: "enrolledAt", updatedAt: "updatedAt" } }
);

// One enrollment per user-project pair
EnrollmentSchema.index({ userId: 1, projectId: 1 }, { unique: true });
EnrollmentSchema.index({ userId: 1, updatedAt: -1, enrolledAt: -1 });
EnrollmentSchema.index({ projectId: 1 });
EnrollmentSchema.index({ completedAt: 1 });

export const UserProjectEnrollment = mongoose.model<IUserProjectEnrollment>(
  "UserProjectEnrollment",
  EnrollmentSchema
);
