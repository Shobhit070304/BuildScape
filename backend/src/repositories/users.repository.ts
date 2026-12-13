import { User } from "../models/User";

async function generateUniqueUsername(seedName: string, email: string): Promise<string> {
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

// User persistence operations.
export const userRepository = {
  findById: (id: string) => User.findById(id).select("-__v"),
  findByUsername: (username: string) =>
    User.findOne({ username: username.toLowerCase().trim() }).select("-__v"),

  updateUsername: (userId: string, username: string) =>
    User.findByIdAndUpdate(userId, { $set: { username } }, { returnDocument: "after", runValidators: true }).select("-__v"),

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
    ).select("-__v -googleId -githubId"),

  upsertGoogleUser: async (values: {
    googleId: string;
    email: string;
    name: string;
    avatar?: string;
    role?: "user" | "admin";
  }) => {
    const email = values.email.trim().toLowerCase();
    const existing = await User.findOne({
      $or: [{ googleId: values.googleId }, { email }],
    });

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
        { returnDocument: "after" }
      );
      return { user, isNew: false };
    }

    const username = await generateUniqueUsername(values.name, email);
    const user = await User.create({
      googleId: values.googleId,
      email,
      name: values.name,
      avatar: values.avatar,
      username,
      role: values.role ?? "user",
    });
    return { user, isNew: true };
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
  }) => {
    const email = values.email.trim().toLowerCase();
    const byGithubId = await User.findOne({ githubId: values.githubId });

    if (values.linkUserId) {
      if (byGithubId && byGithubId._id.toString() !== values.linkUserId) {
        return { conflict: true as const, user: null, isNew: false };
      }
      const target = await User.findById(values.linkUserId);
      if (!target) {
        return { conflict: false as const, user: null, isNew: false };
      }
      const updates: Record<string, unknown> = { githubId: values.githubId };
      if (!target.githubUrl && values.githubUrl) updates.githubUrl = values.githubUrl;
      if (!target.avatar && values.avatar) updates.avatar = values.avatar;
      const user = await User.findByIdAndUpdate(
        target._id,
        { $set: updates },
        { returnDocument: "after" }
      );
      return { conflict: false as const, user, isNew: false };
    }

    const existing = byGithubId ?? (await User.findOne({ email }));
    if (existing) {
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
        { returnDocument: "after" }
      );
      return { conflict: false as const, user, isNew: false };
    }

    const username = await generateUniqueUsername(values.name, email);
    const user = await User.create({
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
    return { conflict: false as const, user, isNew: true };
  },
};
