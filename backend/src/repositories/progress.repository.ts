import { Types, type ClientSession } from "mongoose";
import { UserProjectEnrollment } from "../models/UserProjectEnrollment";
import { UserTaskProgress } from "../models/UserTaskProgress";
import { UserMilestoneTaskProgress } from "../models/UserMilestoneTaskProgress";

const asObjectId = (value: string | Types.ObjectId) =>
  typeof value === "string" ? new Types.ObjectId(value) : value;

// Enrollment, phase completion, and task checklist persistence operations.
export const progressRepository = {
  enroll: async (userId: string, projectId: string | Types.ObjectId) => {
    const query = { userId: asObjectId(userId), projectId: asObjectId(projectId) };
    try {
      return await UserProjectEnrollment.findOneAndUpdate(
        query,
        // $setOnInsert preserves currentPhaseIndex on re-enroll; only runs on first insert.
        { $setOnInsert: { ...query, currentPhaseIndex: 0 } },
        { upsert: true, returnDocument: "after" }
      ).lean();
    } catch (error) {
      // Concurrent first-time enrollments can race on the unique user/project index.
      if ((error as { code?: number }).code !== 11000) throw error;
      const existing = await UserProjectEnrollment.findOne(query).lean();
      if (!existing) throw error;
      return existing;
    }
  },

  findEnrollment: (userId: string, projectId: string | Types.ObjectId, session?: ClientSession) => {
    const query = UserProjectEnrollment.findOne({
      userId: asObjectId(userId),
      projectId: asObjectId(projectId),
    }).lean();
    return session ? query.session(session) : query;
  },

  getEnrollmentCountsByProject: async (): Promise<Record<string, number>> => {
    const counts = await UserProjectEnrollment.aggregate([
      { $group: { _id: "$projectId", count: { $sum: 1 } } },
    ]);
    const record: Record<string, number> = {};
    for (const item of counts) {
      if (item._id) record[item._id.toString()] = item.count;
    }
    return record;
  },

  listEnrollments: (userId: string) =>
    UserProjectEnrollment.find({ userId: asObjectId(userId) })
      .sort({ updatedAt: -1, enrolledAt: -1 })
      .limit(100)
      .populate("projectId", "-phases.content")
      .lean(),

  markPhaseComplete: (
    userId: string,
    projectId: string | Types.ObjectId,
    phaseId: string,
    session?: ClientSession
  ) =>
    UserTaskProgress.findOneAndUpdate(
      { userId: asObjectId(userId), projectId: asObjectId(projectId), phaseId },
      { userId: asObjectId(userId), projectId: asObjectId(projectId), phaseId, completedAt: new Date() },
      { upsert: true, returnDocument: "after", session }
    ).lean(),

  markPhaseVerified: (
    userId: string,
    projectId: string | Types.ObjectId,
    phaseId: string,
    verificationNote: string,
    session?: ClientSession
  ) =>
    UserTaskProgress.findOneAndUpdate(
      { userId: asObjectId(userId), projectId: asObjectId(projectId), phaseId },
      {
        $set: {
          userId: asObjectId(userId),
          projectId: asObjectId(projectId),
          phaseId,
          verifiedAt: new Date(),
          verificationNote,
        },
        $setOnInsert: { completedAt: new Date() },
      },
      { upsert: true, returnDocument: "after", session }
    ).lean(),

  unmarkPhaseComplete: (
    userId: string,
    projectId: string | Types.ObjectId,
    phaseId: string,
    session?: ClientSession
  ) =>
    UserTaskProgress.findOneAndDelete(
      { userId: asObjectId(userId), projectId: asObjectId(projectId), phaseId },
      { session }
    ).lean(),

  setCurrentPhase: (
    userId: string,
    projectId: string | Types.ObjectId,
    currentPhaseIndex: number,
    session?: ClientSession
  ) =>
    UserProjectEnrollment.findOneAndUpdate(
      { userId: asObjectId(userId), projectId: asObjectId(projectId) },
      { currentPhaseIndex },
      { returnDocument: "after", session }
    ).lean(),

  setProjectCompletedIfMissing: (
    userId: string,
    projectId: string | Types.ObjectId,
    completedAt: Date,
    session?: ClientSession
  ) =>
    UserProjectEnrollment.findOneAndUpdate(
      { userId: asObjectId(userId), projectId: asObjectId(projectId), completedAt: null },
      { $set: { completedAt } },
      { returnDocument: "after", session }
    ).lean(),

  toggleMilestoneTask: async (
    userId: string,
    projectId: string | Types.ObjectId,
    phaseId: string,
    taskId: string,
    completed: boolean,
    session?: ClientSession
  ) => {
    const filter = { userId: asObjectId(userId), projectId: asObjectId(projectId), phaseId, taskId };
    if (completed) {
      await UserMilestoneTaskProgress.findOneAndUpdate(
        filter,
        { ...filter, completedAt: new Date() },
        { upsert: true, returnDocument: "after", session }
      );
    } else {
      await UserMilestoneTaskProgress.findOneAndDelete(filter, { session });
    }
    await UserProjectEnrollment.updateOne(
      { userId: asObjectId(userId), projectId: asObjectId(projectId) },
      { $set: { updatedAt: new Date() } },
      { session }
    );
  },

  markAllPhaseTasksComplete: async (
    userId: string,
    projectId: string | Types.ObjectId,
    phaseId: string,
    taskIds: string[],
    session?: ClientSession
  ) => {
    if (!taskIds.length) return;
    const now = new Date();
    const uid = asObjectId(userId);
    const pid = asObjectId(projectId);
    const ops = taskIds.map((taskId) => ({
      updateOne: {
        filter: { userId: uid, projectId: pid, phaseId, taskId },
        update: { $set: { userId: uid, projectId: pid, phaseId, taskId, completedAt: now } },
        upsert: true,
      },
    }));
    await UserMilestoneTaskProgress.bulkWrite(ops, { session });
  },

  listCompletedTasks: async (userId: string, projectId: string | Types.ObjectId, session?: ClientSession) => {
    const query = UserMilestoneTaskProgress.find({
      userId: asObjectId(userId),
      projectId: asObjectId(projectId),
    })
      .select("phaseId taskId")
      .lean();
    const records = await (session ? query.session(session) : query);
    const map: Record<string, string[]> = {};
    for (const record of records) {
      if (!map[record.phaseId]) map[record.phaseId] = [];
      map[record.phaseId].push(record.taskId);
    }
    return map;
  },

  clearPhaseProgress: async (userId: string, projectId: string | Types.ObjectId, session?: ClientSession) => {
    const filter = { userId: asObjectId(userId), projectId: asObjectId(projectId) };
    await Promise.all([
      UserTaskProgress.deleteMany(filter, { session }),
      UserMilestoneTaskProgress.deleteMany(filter, { session }),
    ]);
  },

  deleteProjectData: async (projectId: string | Types.ObjectId, session?: ClientSession) => {
    const pid = asObjectId(projectId);
    const opts = session ? { session } : {};
    await Promise.all([
      UserProjectEnrollment.deleteMany({ projectId: pid }, opts),
      UserTaskProgress.deleteMany({ projectId: pid }, opts),
      UserMilestoneTaskProgress.deleteMany({ projectId: pid }, opts),
    ]);
  },

  listCompletedPhases: (userId: string, projectId: string | Types.ObjectId, session?: ClientSession) => {
    const query = UserTaskProgress.find({
      userId: asObjectId(userId),
      projectId: asObjectId(projectId),
    })
      .select("phaseId completedAt verifiedAt")
      .lean();
    return session ? query.session(session) : query;
  },

  listCompletedPhasesByProjectIds: (userId: string, projectIds: Types.ObjectId[]) => {
    if (projectIds.length === 0) return Promise.resolve([]);
    return UserTaskProgress.find({
      userId: asObjectId(userId),
      projectId: { $in: projectIds },
    })
      .select("projectId phaseId")
      .lean();
  },

  countByPhaseIds: (projectId: string | Types.ObjectId, phaseIds: string[]) =>
    UserTaskProgress.countDocuments({ projectId: asObjectId(projectId), phaseId: { $in: phaseIds } }),
};
