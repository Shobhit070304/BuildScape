import { Types, type ClientSession } from "mongoose";
import { CurriculumIssue, type CurriculumIssueStatus } from "../models/CurriculumIssue";
import { UserPhaseNote } from "../models/UserPhaseNote";

const objectId = (id: string) => new Types.ObjectId(id);

export const feedbackRepository = {
  getNote: (userId: string, projectId: Types.ObjectId, phaseId: string) =>
    UserPhaseNote.findOne({ userId: objectId(userId), projectId, phaseId }).select("content").lean(),
  listProjectNotes: (userId: string, projectId: Types.ObjectId) =>
    UserPhaseNote.find({ userId: objectId(userId), projectId })
      .select("phaseId content updatedAt")
      .lean(),
  saveNote: (userId: string, projectId: Types.ObjectId, phaseId: string, content: string) =>
    UserPhaseNote.findOneAndUpdate(
      { userId: objectId(userId), projectId, phaseId },
      { $set: { content }, $setOnInsert: { userId: objectId(userId), projectId, phaseId } },
      { upsert: true, returnDocument: "after", runValidators: true }
    ).lean(),
  deleteNote: (userId: string, projectId: Types.ObjectId, phaseId: string) =>
    UserPhaseNote.deleteOne({ userId: objectId(userId), projectId, phaseId }),
  countNotesByPhaseIds: (projectId: Types.ObjectId, phaseIds: string[]) =>
    UserPhaseNote.countDocuments({ projectId, phaseId: { $in: phaseIds } }),
  createIssue: (data: {
    userId: string; projectId: Types.ObjectId; phaseId: string;
    phaseTitle: string;
    category: "outdated" | "broken" | "unclear" | "other"; message: string;
  }) => CurriculumIssue.create({ ...data, userId: objectId(data.userId) }),
  listIssues: (status?: CurriculumIssueStatus) => {
    const query = status ? { status } : {};
    return CurriculumIssue.find(query)
      .sort({ createdAt: -1 })
      .limit(200)
      .populate("projectId", "slug title")
      .populate("userId", "name username")
      .lean();
  },
  listUserIssues: (userId: string) =>
    CurriculumIssue.find({ userId: objectId(userId) })
      .sort({ createdAt: -1 })
      .limit(100)
      .populate("projectId", "slug title")
      .lean(),
  updateIssueStatus: (id: Types.ObjectId, status: CurriculumIssueStatus) =>
    CurriculumIssue.findByIdAndUpdate(id, { $set: { status } }, { returnDocument: "after", runValidators: true })
      .populate("projectId", "slug title")
      .populate("userId", "name username email emailNotifications")
      .lean(),
  deleteProjectFeedback: async (projectId: Types.ObjectId, session?: ClientSession) => {
    const opts = session ? { session } : {};
    await Promise.all([
      UserPhaseNote.deleteMany({ projectId }, opts),
      CurriculumIssue.deleteMany({ projectId }, opts),
    ]);
  },
};
