import "dotenv/config";
import mongoose from "mongoose";
import { User } from "../models/User";
import { Discussion } from "../models/Discussion";
import { DiscussionComment } from "../models/DiscussionComment";
import { Review } from "../models/Review";
import { UserProjectEnrollment } from "../models/UserProjectEnrollment";
import { UserTaskProgress } from "../models/UserTaskProgress";
import { UserMilestoneTaskProgress } from "../models/UserMilestoneTaskProgress";
import { UserPhaseNote } from "../models/UserPhaseNote";

const SEEDED_GOOGLE_IDS = [
  "seed-user-alex-chen",
  "seed-user-elena-rostova",
  "seed-user-marcus-vance",
];

async function cleanupDemoData() {
  if (process.env.NODE_ENV === "production") {
    throw new Error("This cleanup is disabled in production.");
  }
  if (process.env.CONFIRM_DEMO_DATA_CLEANUP !== "1") {
    throw new Error("Set CONFIRM_DEMO_DATA_CLEANUP=1 to remove the known seeded demo accounts and their activity.");
  }
  if (!process.env.MONGODB_URI) throw new Error("MONGODB_URI is required.");

  await mongoose.connect(process.env.MONGODB_URI);
  try {
    const users = await User.find({ googleId: { $in: SEEDED_GOOGLE_IDS } }).select("_id").lean();
    const userIds = users.map(({ _id }) => _id);
    if (userIds.length === 0) {
      console.log("No known seeded demo accounts were found.");
      return;
    }

    const discussions = await Discussion.find({ author: { $in: userIds } }).select("_id").lean();
    const discussionIds = discussions.map(({ _id }) => _id);

    await Promise.all([
      DiscussionComment.deleteMany({ $or: [{ author: { $in: userIds } }, { discussionId: { $in: discussionIds } }] }),
      Discussion.deleteMany({ _id: { $in: discussionIds } }),
      Discussion.updateMany({}, { $pull: { upvotes: { $in: userIds } } }),
      DiscussionComment.updateMany({}, { $pull: { upvotes: { $in: userIds } } }),
      Review.deleteMany({ userId: { $in: userIds } }),
      UserProjectEnrollment.deleteMany({ userId: { $in: userIds } }),
      UserTaskProgress.deleteMany({ userId: { $in: userIds } }),
      UserMilestoneTaskProgress.deleteMany({ userId: { $in: userIds } }),
      UserPhaseNote.deleteMany({ userId: { $in: userIds } }),
      User.deleteMany({ _id: { $in: userIds }, googleId: { $in: SEEDED_GOOGLE_IDS } }),
    ]);

    console.log(`Removed ${userIds.length} known demo accounts and their seeded activity.`);
  } finally {
    await mongoose.disconnect();
  }
}

cleanupDemoData().catch((error) => {
  console.error("Demo data cleanup failed:", error);
  process.exitCode = 1;
});
