import mongoose, { Schema } from "mongoose";

export type OutboxJobType =
  | "send_welcome_email"
  | "send_reply_email"
  | "send_solution_email"
  | "send_issue_resolved_email"
  | "create_notification"
  | "revalidate_frontend";

export type OutboxJobStatus = "pending" | "processing" | "completed" | "dead_letter";

export interface IOutboxJob {
  type: OutboxJobType;
  payload: Record<string, unknown>;
  idempotencyKey?: string;
  status: OutboxJobStatus;
  attempts: number;
  maxAttempts: number;
  nextRunAt: Date;
  lastError?: string;
  completedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const OutboxJobSchema = new Schema<IOutboxJob>(
  {
    type: {
      type: String,
      enum: [
        "send_welcome_email",
        "send_reply_email",
        "send_solution_email",
        "send_issue_resolved_email",
        "create_notification",
        "revalidate_frontend",
      ],
      required: true,
    },
    payload: { type: Schema.Types.Mixed, required: true },
    idempotencyKey: { type: String, unique: true, sparse: true },
    status: {
      type: String,
      enum: ["pending", "processing", "completed", "dead_letter"],
      default: "pending",
    },
    attempts: { type: Number, default: 0 },
    maxAttempts: { type: Number, default: 5 },
    nextRunAt: { type: Date, default: Date.now },
    lastError: { type: String },
    completedAt: { type: Date },
  },
  { timestamps: true }
);

OutboxJobSchema.index({ status: 1, nextRunAt: 1 });
OutboxJobSchema.index({ completedAt: 1 }, { expireAfterSeconds: 7 * 24 * 60 * 60 });

export const OutboxJob = mongoose.model<IOutboxJob>("OutboxJob", OutboxJobSchema);
