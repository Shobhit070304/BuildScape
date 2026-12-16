import { Types } from "mongoose";
import { User, type IUser } from "../models/User";

export async function generateUniqueUsername(seedName: string, email: string): Promise<string> {
  const slug = (seedName || email.split("@")[0] || "builder")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 20);

  const baseHandle = slug || "builder";
  let candidate = baseHandle;
  let taken = await User.findOne({ username: candidate }).select("_id").lean();
  while (taken) {
    candidate = `${baseHandle}-${Math.floor(1000 + Math.random() * 9000)}`;
    taken = await User.findOne({ username: candidate }).select("_id").lean();
  }
  return candidate;
}

function isDuplicateKeyError(error: unknown): boolean {
  return (error as { code?: number } | null)?.code === 11000;
}

// User persistence operations.
export const userRepository = {
  findById: (id: string) => User.findById(id).select("-__v").lean(),
  findByUsername: (username: string) =>
    User.findOne({ username: username.toLowerCase().trim() }).select("-__v").lean(),

  updateUsername: (userId: string, username: string) =>
    User.findByIdAndUpdate(
      userId,
      { $set: { username } },
      { returnDocument: "after", runValidators: true }
    )
      .select("-__v")
      .lean(),

  updateProfile: (
    userId: string,
    profile: {
      name?: string;
      bio?: string;
      location?: string;
      githubUrl?: string;
      twitterUrl?: string;
      portfolioUrl?: string;
      linkedinUrl?: string;
      skills?: string[];
      emailNotifications?: boolean;
    }
  ) =>
    User.findByIdAndUpdate(
      userId,
      { $set: profile },
      { returnDocument: "after", runValidators: true }
    )
      .select("-__v")
      .lean(),

  linkGoogleAccount: async (userId: string, values: { googleId: string; avatar?: string }) => {
    const byGoogle = await User.findOne({ googleId: values.googleId }).select("_id").lean();
    if (byGoogle && byGoogle._id.toString() !== userId) {
      return { conflict: true as const, user: null };
    }
    const target = await User.findById(userId).select("avatar googleId").lean();
    if (!target) {
      return { conflict: false as const, user: null };
    }
    if (target.googleId && target.googleId !== values.googleId) {
      return { conflict: true as const, user: null };
    }

    const updates: Record<string, unknown> = { googleId: values.googleId };
    if (!target.avatar && values.avatar) updates.avatar = values.avatar;
    const user = await User.findByIdAndUpdate(
      userId,
      { $set: updates },
      { returnDocument: "after", runValidators: true }
    )
      .select("-__v")
      .lean();
    return { conflict: false as const, user };
  },

  unlinkProvider: async (userId: string, provider: "google" | "github") => {
    const user = await User.findById(userId).select("googleId githubId").lean();
    if (!user) return { status: "not_found" as const, user: null };

    const hasGoogle = Boolean(user.googleId);
    const hasGithub = Boolean(user.githubId);
    if ((provider === "google" && !hasGoogle) || (provider === "github" && !hasGithub)) {
      return { status: "not_linked" as const, user: null };
    }
    if (!hasGoogle || !hasGithub) {
      return { status: "last_provider" as const, user: null };
    }

    const field = provider === "google" ? "googleId" : "githubId";
    const updated = await User.findByIdAndUpdate(
      userId,
      { $unset: { [field]: 1 } },
      { returnDocument: "after" }
    )
      .select("-__v")
      .lean();
    return { status: "ok" as const, user: updated };
  },

  upsertGoogleUser: async (values: {
    googleId: string;
    email: string;
    name: string;
    avatar?: string;
    role?: "user" | "admin";
  }): Promise<{ user: (IUser & { _id: Types.ObjectId }) | null; isNew: boolean }> => {
    const email = values.email.trim().toLowerCase();
    const existing = await User.findOne({
      $or: [{ googleId: values.googleId }, { email }],
    }).lean();

    if (existing) {
      const updates: Record<string, unknown> = {
        googleId: values.googleId,
        email,
      };
      if (!existing.avatar && values.avatar) updates.avatar = values.avatar;
      if (!existing.username) {
        updates.username = await generateUniqueUsername(values.name, email);
      }
      if (values.role === "admin" && existing.role !== "admin") {
        updates.role = "admin";
      }
      const user = await User.findByIdAndUpdate(
        existing._id,
        { $set: updates },
        { returnDocument: "after", runValidators: true }
      ).lean();
      return { user, isNew: false };
    }

    for (let attempt = 0; attempt < 2; attempt++) {
      const username = await generateUniqueUsername(values.name, email);
      try {
        const created = await User.create({
          googleId: values.googleId,
          email,
          name: values.name,
          avatar: values.avatar,
          username,
          role: values.role ?? "user",
        });
        return { user: created.toObject() as IUser & { _id: Types.ObjectId }, isNew: true };
      } catch (error) {
        if (!isDuplicateKeyError(error)) throw error;
        const raced = await User.findOne({ $or: [{ googleId: values.googleId }, { email }] }).lean();
        if (raced) return { user: raced, isNew: false };
      }
    }

    const fallback = await User.findOne({ $or: [{ googleId: values.googleId }, { email }] }).lean();
    return { user: fallback, isNew: false };
  },

  upsertGithubUser: async (values: {
    githubId: string;
    email: string;
    name: string;
    avatar?: string;
    githubUrl?: string;
    bio?: string;
    location?: string;
    role?: "user" | "admin";
    linkUserId?: string;
  }): Promise<{
    conflict: boolean;
    user: (IUser & { _id: Types.ObjectId }) | null;
    isNew: boolean;
  }> => {
    const email = values.email.trim().toLowerCase();
    const byGithubId = await User.findOne({ githubId: values.githubId }).lean();

    if (values.linkUserId) {
      if (byGithubId && byGithubId._id.toString() !== values.linkUserId) {
        return { conflict: true, user: null, isNew: false };
      }
      const target = await User.findById(values.linkUserId).lean();
      if (!target) {
        return { conflict: false, user: null, isNew: false };
      }
      if (target.githubId && target.githubId !== values.githubId) {
        return { conflict: true, user: null, isNew: false };
      }
      const updates: Record<string, unknown> = { githubId: values.githubId };
      if (!target.githubUrl && values.githubUrl) updates.githubUrl = values.githubUrl;
      if (!target.avatar && values.avatar) updates.avatar = values.avatar;
      const user = await User.findByIdAndUpdate(
        target._id,
        { $set: updates },
        { returnDocument: "after", runValidators: true }
      ).lean();
      return { conflict: false, user, isNew: false };
    }

    const existing = byGithubId ?? (await User.findOne({ email }).lean());
    if (existing) {
      if (existing.githubId && existing.githubId !== values.githubId) {
        return { conflict: true, user: null, isNew: false };
      }
      const updates: Record<string, unknown> = { githubId: values.githubId };
      if (!existing.githubUrl && values.githubUrl) updates.githubUrl = values.githubUrl;
      if (!existing.avatar && values.avatar) updates.avatar = values.avatar;
      if (!existing.username) {
        updates.username = await generateUniqueUsername(values.name, email);
      }
      if (values.role === "admin" && existing.role !== "admin") {
        updates.role = "admin";
      }
      const user = await User.findByIdAndUpdate(
        existing._id,
        { $set: updates },
        { returnDocument: "after", runValidators: true }
      ).lean();
      return { conflict: false, user, isNew: false };
    }

    for (let attempt = 0; attempt < 2; attempt++) {
      const username = await generateUniqueUsername(values.name, email);
      try {
        const created = await User.create({
          githubId: values.githubId,
          email,
          name: values.name,
          avatar: values.avatar,
          githubUrl: values.githubUrl ?? "",
          bio: (values.bio ?? "").slice(0, 300),
          location: (values.location ?? "").slice(0, 100),
          username,
          role: values.role ?? "user",
        });
        return {
          conflict: false,
          user: created.toObject() as IUser & { _id: Types.ObjectId },
          isNew: true,
        };
      } catch (error) {
        if (!isDuplicateKeyError(error)) throw error;
        const raced = await User.findOne({ $or: [{ githubId: values.githubId }, { email }] }).lean();
        if (raced) return { conflict: false, user: raced, isNew: false };
      }
    }

    const fallback = await User.findOne({ $or: [{ githubId: values.githubId }, { email }] }).lean();
    return { conflict: false, user: fallback, isNew: false };
  },
};
