import type { RequestHandler } from "express";
import AppError from "../../errors/AppError.js";
import catchAsync from "../../utils/catchAsync.js";
import sendResponse from "../../utils/sendResponse.js";
import {
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from "./notification.service.js";

const requireUserId = (req: Parameters<RequestHandler>[0]): string => {
  if (!req.user?.id) throw new AppError(401, "Authentication required");
  return req.user.id;
};

export const listNotificationsController: RequestHandler = catchAsync(
  async (req, res) => {
    const result = await listNotifications(requireUserId(req), req.query);
    sendResponse(res, {
      statusCode: 200,
      success: true,
      message: "Notifications retrieved successfully",
      data: result,
    });
  },
);

export const markNotificationReadController: RequestHandler = catchAsync(
  async (req, res) => {
    const result = await markNotificationRead(
      requireUserId(req),
      req.params.notificationId,
    );
    sendResponse(res, {
      statusCode: 200,
      success: true,
      message: "Notification marked as read",
      data: result,
    });
  },
);

export const markAllNotificationsReadController: RequestHandler = catchAsync(
  async (req, res) => {
    const count = await markAllNotificationsRead(requireUserId(req));
    sendResponse(res, {
      statusCode: 200,
      success: true,
      message: "Notifications marked as read",
      data: { modifiedCount: count },
    });
  },
);
