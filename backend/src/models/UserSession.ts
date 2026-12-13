import mongoose, { Schema } from "mongoose";

export type AuthProvider = "google" | "github";

export interface IUserSession {
  userId: mongoose.Types.ObjectId;
  sessionId: string;
  provider: AuthProvider;
  userAgent: string;
  ipAddress: string;
  lastActiveAt: Date;
  revokedAt?: Date;
  expiresAt: Date;
  createdAt?: Date;
}

const UserSessionSchema = new Schema<IUserSession>(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    sessionId: { type: String, required: true, unique: true },
    provider: { type: String, enum: ["google", "github"], required: true },
    userAgent: { type: String, default: "", maxlength: 300 },
    ipAddress: { type: String, default: "", maxlength: 100 },
    lastActiveAt: { type: Date, default: Date.now },
    revokedAt: { type: Date },
    expiresAt: { type: Date, required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

UserSessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
UserSessionSchema.index({ userId: 1, revokedAt: 1, lastActiveAt: -1 });

export const UserSession = mongoose.model<IUserSession>("UserSession", UserSessionSchema);
