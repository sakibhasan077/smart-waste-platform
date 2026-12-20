import type { Request, RequestHandler } from "express";
import AppError from "../errors/AppError.js";
import catchAsync from "../utils/catchAsync.js";

export interface AuthenticatedUser {
  id: string;
  role?: string;
  blocked?: boolean;
}

interface BetterAuthSession {
  user: AuthenticatedUser;
}

export interface BetterAuthInstance {
  api: {
    getSession: (options: { headers: Headers }) => Promise<BetterAuthSession | null>;
  };
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthenticatedUser;
    }
  }
}

const getRequestHeaders = (req: Request): Headers => {
  const headers = new Headers();

  for (const [name, value] of Object.entries(req.headers)) {
    if (typeof value === "string") {
      headers.set(name, value);
    } else if (Array.isArray(value)) {
      headers.set(
        name,
        name.toLowerCase() === "cookie" ? value.join("; ") : value.join(", "),
      );
    }
  }

  return headers;
};

export const createAuthMiddleware = (auth: BetterAuthInstance) => {
  const verifyToken: RequestHandler = catchAsync(async (req, _res, next) => {
    const session = await auth.api.getSession({
      headers: getRequestHeaders(req),
    });

    if (!session) {
      throw new AppError(401, "Authentication required");
    }

    req.user = session.user;
    next();
  });

  const verifyRole = (role: string): RequestHandler => (req, _res, next) => {
    if (!req.user) {
      return next(new AppError(401, "Authentication required"));
    }

    if (req.user.blocked === true) {
      return next(new AppError(403, "Account is blocked"));
    }

    if (req.user.role !== role) {
      return next(new AppError(403, "Insufficient permissions"));
    }

    next();
  };

  return {
    verifyToken,
    verifyCustomer: verifyRole("customer"),
    verifyVendor: verifyRole("vendor"),
    verifyAdmin: verifyRole("admin"),
  };
};
