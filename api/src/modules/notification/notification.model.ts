import mongoose, { Schema } from "mongoose";
import type { Notification } from "./notification.interface.js";

const notificationSchema = new Schema<Notification>(
  {
    recipientId: { type: String, required: true, trim: true },
    type: { type: String, required: true, trim: true },
    title: { type: String, required: true, trim: true },
    message: { type: String, required: true, trim: true },
    requestId: { type: Schema.Types.ObjectId, required: true },
    isRead: { type: Boolean, required: true, default: false },
    eventKey: { type: String, required: true, trim: true },
  },
  { collection: "notifications", timestamps: { createdAt: true, updatedAt: false } },
);

notificationSchema.index(
  { recipientId: 1, eventKey: 1 },
  { unique: true, name: "unique_notification_event_per_recipient" },
);
notificationSchema.index(
  { recipientId: 1, createdAt: -1, _id: -1 },
  { name: "notification_recipient_created" },
);

const NotificationModel =
  mongoose.models.Notification ??
  mongoose.model<Notification>("Notification", notificationSchema);

export default NotificationModel;
