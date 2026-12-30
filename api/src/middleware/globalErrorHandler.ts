import type { ErrorRequestHandler } from "express";
import AppError from "../errors/AppError.js";

const globalErrorHandler: ErrorRequestHandler = (err, req, res, next) => {
  let statusCode = 500;
  let message = "Internal Server Error";
  if (err instanceof AppError) {
    statusCode = err.statusCode;
    message = err.message;
  }
  if (res.headersSent) {
    return next(err);
  }
  if (statusCode === 500) {
    console.error(err);
  }
  const body: {
    success: false;
    message: string;
    code?: string;
    details?: unknown;
  } = {
    success: false,
    message,
  };
  if (err instanceof AppError) {
    if (err.code !== undefined) {
      body.code = err.code;
    }
    if (err.details !== undefined) {
      body.details = err.details;
    }
  }
  res.status(statusCode).json(body);
};
export default globalErrorHandler;
