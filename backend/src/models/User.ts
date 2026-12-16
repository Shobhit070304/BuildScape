import mongoose, { Schema } from "mongoose";

export interface IUser {
  googleId?: string;
  githubId?: string;
  email: string;
  name: string;
  username?: string;
  avatar?: string;
  bio?: string;
  location?: string;
  githubUrl?: string;
  twitterUrl?: string;
  portfolioUrl?: string;
  linkedinUrl?: string;
  skills?: string[];
  savedProjects?: string[];
  role: "user" | "admin";
  emailNotifications?: boolean;
  tokenValidAfter?: Date;
  createdAt?: Date;
  updatedAt?: Date;
}

const UserSchema = new Schema<IUser>(
  {
    googleId: { type: String, unique: true, sparse: true },
    githubId: { type: String, unique: true, sparse: true },
    email: { type: String, required: true, unique: true, trim: true, lowercase: true },
    name: { type: String, required: true },
    username: { type: String, unique: true, sparse: true, trim: true, lowercase: true },
    avatar: { type: String },
    bio: { type: String, default: "", maxlength: 300 },
    location: { type: String, default: "", maxlength: 100 },
    githubUrl: { type: String, default: "" },
    twitterUrl: { type: String, default: "" },
    portfolioUrl: { type: String, default: "" },
    linkedinUrl: { type: String, default: "" },
    skills: { type: [String], default: [] },
    savedProjects: { type: [String], default: [] },
    role: { type: String, enum: ["user", "admin"], default: "user" },
    emailNotifications: { type: Boolean, default: true },
    tokenValidAfter: { type: Date },
  },
  { timestamps: true }
);

UserSchema.index({ savedProjects: 1 });

export const User = mongoose.model<IUser>("User", UserSchema);
