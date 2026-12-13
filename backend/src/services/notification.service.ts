import { Types } from "mongoose";
import { Notification, type NotificationType } from "../models/Notification";
import { HttpError } from "./httpError";

export const notificationService = {
  async create(input: {
    userId: string | Types.ObjectId;
    type: NotificationType;
    title: string;
    message: string;
    link: string;
  }) {
    const uid = typeof input.userId === "string" ? new Types.ObjectId(input.userId) : input.userId;
    return Notification.create({
      userId: uid,
      type: input.type,
      title: input.title.slice(0, 140),
      message: input.message.slice(0, 400),
      link: input.link.slice(0, 240),
    });
  },

  async listForUser(userId: string) {
    if (!Types.ObjectId.isValid(userId)) throw new HttpError(400, "Invalid user ID");
    const uid = new Types.ObjectId(userId);
    const [items, unreadCount] = await Promise.all([
      Notification.find({ userId: uid }).sort({ createdAt: -1 }).limit(25).lean(),
      Notification.countDocuments({ userId: uid, read: false }),
    ]);
    return {
      unreadCount,
      notifications: items.map((item) => ({
        id: item._id.toString(),
        type: item.type,
        title: item.title,
        message: item.message,
        link: item.link,
        read: item.read,
        createdAt: item.createdAt,
      })),
    };
  },

  async markRead(userId: string, notificationId: string) {
    if (!Types.ObjectId.isValid(userId) || !Types.ObjectId.isValid(notificationId)) {
      throw new HttpError(404, "Notification not found");
    }
    const updated = await Notification.findOneAndUpdate(
      { _id: new Types.ObjectId(notificationId), userId: new Types.ObjectId(userId) },
      { $set: { read: true } },
      { returnDocument: "after" }
    ).lean();
    if (!updated) throw new HttpError(404, "Notification not found");
    return { success: true };
  },

  async markAllRead(userId: string) {
    if (!Types.ObjectId.isValid(userId)) throw new HttpError(400, "Invalid user ID");
    await Notification.updateMany(
      { userId: new Types.ObjectId(userId), read: false },
      { $set: { read: true } }
    );
    return { success: true };
  },
};
