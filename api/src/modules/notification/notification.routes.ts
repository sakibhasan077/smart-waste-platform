import { Router, type RequestHandler } from "express";

export const createNotificationRouter = (dependencies: {
  verifyToken: RequestHandler;
  list: RequestHandler;
  markRead: RequestHandler;
  markAllRead: RequestHandler;
}) => {
  const router = Router();
  router.get("/", dependencies.verifyToken, dependencies.list);
  router.patch("/read-all", dependencies.verifyToken, dependencies.markAllRead);
  router.patch("/:notificationId/read", dependencies.verifyToken, dependencies.markRead);
  return router;
};
