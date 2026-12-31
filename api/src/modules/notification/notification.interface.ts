import type { Types } from "mongoose";

export interface Notification {
  recipientId: string;
  type: string;
  title: string;
  message: string;
  requestId: Types.ObjectId;
  isRead: boolean;
  eventKey: string;
  createdAt: Date;
}

export interface NotificationRecord extends Notification {
  _id: Types.ObjectId;
}

export interface NotificationRepository {
  createOnce(notification: Notification): Promise<void>;
  list(recipientId: string, skip: number, limit: number): Promise<NotificationRecord[]>;
  count(recipientId: string): Promise<number>;
  markRead(recipientId: string, notificationId: string): Promise<NotificationRecord | null>;
  markAllRead(recipientId: string): Promise<number>;
}
