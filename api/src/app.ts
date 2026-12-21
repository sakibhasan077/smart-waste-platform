import express from "express";
import cors from "cors";
import router from "./routes/index.js";
import globalErrorHandler from "./middleware/globalErrorHandler.js";
import env from "./config/env.js";

const app = express();
app.use(cors({ origin: env.FRONTEND_URL }));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.get("/", (req, res) => {
  res.status(200).json({
    success: true,
    message: "Express TypeScript API is running",
  });
});
// Register all application routes
app.use("/api/v1", router);
// Global error handler
app.use(globalErrorHandler);
export default app;
