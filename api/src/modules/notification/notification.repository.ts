import { Types } from "mongoose";
import NotificationModel from "./notification.model.js";
import type {
  Notification,
  NotificationRecord,
  NotificationRepository,
} from "./notification.interface.js";

export const createNotificationRepository = (): NotificationRepository => ({
  createOnce: async (notification: Notification) => {
    try {
      await NotificationModel.updateOne(
        {
          recipientId: notification.recipientId,
          eventKey: notification.eventKey,
        },
        { $setOnInsert: notification },
        { upsert: true },
      ).exec();
    } catch (error) {
      if (
        typeof error === "object" &&
        error !== null &&
        "code" in error &&
        (error as { code?: unknown }).code === 11000
      ) {
        return;
      }
      throw error;
    }
  },

  list: async (recipientId, skip, limit) => {
    const items = await NotificationModel.find({ recipientId })
      .sort({ createdAt: -1, _id: -1 })
      .skip(skip)
      .limit(limit)
      .lean()
      .exec();
    return items as unknown as NotificationRecord[];
  },

  count: (recipientId) => NotificationModel.countDocuments({ recipientId }).exec(),

  markRead: async (recipientId, notificationId) => {
    const item = await NotificationModel.findOneAndUpdate(
      { _id: new Types.ObjectId(notificationId), recipientId },
      { $set: { isRead: true } },
      { new: true },
    )
      .lean()
      .exec();
    return (item as unknown as NotificationRecord | null) ?? null;
  },

  markAllRead: async (recipientId) => {
    const result = await NotificationModel.updateMany(
      { recipientId, isRead: false },
      { $set: { isRead: true } },
    ).exec();
    return result.modifiedCount;
  },
});
