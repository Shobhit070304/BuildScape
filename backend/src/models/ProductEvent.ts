import { Schema, model } from "mongoose";

export const PRODUCT_EVENT_NAMES = [
  "sample_opened",
  "sample_task_completed",
  "sample_tour_completed",
  "signup",
  "project_enrolled",
  "phase_completed",
  "repository_check_passed",
] as const;

const ProductEventSchema = new Schema(
  {
    name: {
      type: String,
      enum: PRODUCT_EVENT_NAMES,
      required: true,
    },
    projectSlug: { type: String, trim: true, maxlength: 120 },
    createdAt: { type: Date, default: Date.now, expires: 60 * 60 * 24 * 90 },
  },
  { versionKey: false }
);

ProductEventSchema.index({ createdAt: -1, name: 1 });

export const ProductEvent = model("ProductEvent", ProductEventSchema);
