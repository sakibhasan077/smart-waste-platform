import app from "./app.js";
import connectDB from "./config/db.js";
import env from "./config/env.js";
import mongoose from "mongoose";
import { processPendingNotificationOutboxBatch } from "./modules/notification/notification.service.js";
import { createNotificationOutboxWorker } from "./modules/notification/notification-outbox.worker.js";

const notificationOutboxWorker = createNotificationOutboxWorker(
  processPendingNotificationOutboxBatch,
);

const startServer = async (): Promise<void> => {
  try {
    await connectDB();
    notificationOutboxWorker.start();
    const server = app.listen(env.PORT, () => {
      console.log(`Server running on port ${env.PORT}`);
    });
    let shuttingDown = false;
    const shutdown = async (signal: string): Promise<void> => {
      if (shuttingDown) return;
      shuttingDown = true;
      console.log(`Received ${signal}; shutting down`);
      try {
        await notificationOutboxWorker.stop();
      } catch (error) {
        console.error("Notification outbox worker shutdown failed:", error);
        process.exitCode = 1;
      }
      try {
        await new Promise<void>((resolve, reject) => {
          server.close((error) => (error ? reject(error) : resolve()));
        });
      } catch (error) {
        console.error("HTTP server shutdown failed:", error);
        process.exitCode = 1;
      }
      try {
        await mongoose.disconnect();
      } catch (error) {
        console.error("MongoDB shutdown failed:", error);
        process.exitCode = 1;
      }
    };
    process.once("SIGINT", () => void shutdown("SIGINT"));
    process.once("SIGTERM", () => void shutdown("SIGTERM"));
  } catch (error) {
    console.error("Application startup failed:", error);
    process.exit(1);
  }
};
startServer();
