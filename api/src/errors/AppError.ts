export interface AppErrorOptions {
  code?: string;
  details?: unknown;
}

class AppError extends Error {
  public statusCode: number;
  public code?: string;
  public details?: unknown;

  constructor(statusCode: number, message: string, options: AppErrorOptions = {}) {
    super(message);
    this.statusCode = statusCode;
    if (options.code !== undefined) {
      this.code = options.code;
    }
    if (options.details !== undefined) {
      this.details = options.details;
    }
    Error.captureStackTrace(this, this.constructor);
  }
}
export default AppError;
