import mongoose, { Schema } from "mongoose";

export type NotificationType =
  | "welcome"
  | "discussion_reply"
  | "solution_accepted"
  | "issue_resolved";

export interface INotification {
  userId: mongoose.Types.ObjectId;
  type: NotificationType;
  title: string;
  message: string;
  link: string;
  read: boolean;
  createdAt?: Date;
}

const NotificationSchema = new Schema<INotification>(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    type: {
      type: String,
      enum: ["welcome", "discussion_reply", "solution_accepted", "issue_resolved"],
      required: true,
    },
    title: { type: String, required: true, maxlength: 140 },
    message: { type: String, required: true, maxlength: 400 },
    link: { type: String, required: true, maxlength: 240 },
    read: { type: Boolean, default: false },
    createdAt: { type: Date, default: Date.now, expires: 60 * 60 * 24 * 60 },
  },
  { versionKey: false }
);

NotificationSchema.index({ userId: 1, read: 1, createdAt: -1 });
NotificationSchema.index({ userId: 1, createdAt: -1 });

export const Notification = mongoose.model<INotification>("Notification", NotificationSchema);
