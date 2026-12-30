import type { Request, RequestHandler } from "express";
import AppError from "../errors/AppError.js";
import catchAsync from "../utils/catchAsync.js";

export type UserRole = "admin" | "operator" | "customer";

export interface AuthenticatedUser {
  id: string;
  role: UserRole;
  /** Verified Better Auth profile fields, present only when the session provides them. */
  name?: string;
  email?: string;
  phoneNumber?: string;
}

interface BetterAuthSession {
  user: {
    id: string;
    role?: unknown;
    banned?: unknown;
    name?: unknown;
    email?: unknown;
    phoneNumber?: unknown;
  };
}

export interface BetterAuthInstance {
  api: {
    getSession: (options: {
      headers: Headers;
      query?: { disableCookieCache?: boolean };
    }) => Promise<BetterAuthSession | null>;
  };
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthenticatedUser;
    }
  }
}

const isUserRole = (role: unknown): role is UserRole =>
  role === "admin" || role === "operator" || role === "customer";

export const createAuthMiddleware = (auth: BetterAuthInstance) => {
  const verifyToken: RequestHandler = catchAsync(async (req, _res, next) => {
    const authorization = req.get("authorization");
    if (!authorization || !/^Bearer\s+\S+$/i.test(authorization)) {
      throw new AppError(401, "Authentication required", {
        code: "AUTH_REQUIRED",
      });
    }

    let session: BetterAuthSession | null;
    try {
      session = await auth.api.getSession({
        headers: new Headers({ authorization }),
        query: { disableCookieCache: true },
      });
    } catch (error) {
      const errorName = error instanceof Error ? error.name : "UnknownError";
      console.error("Better Auth session verification failed", { errorName });
      throw new AppError(503, "Session verification unavailable", {
        code: "AUTH_UNAVAILABLE",
      });
    }

    if (!session) {
      throw new AppError(401, "Authentication required", {
        code: "AUTH_REQUIRED",
      });
    }

    if (session.user.banned === true) {
      throw new AppError(403, "Account is deactivated", {
        code: "ACCOUNT_DEACTIVATED",
      });
    }

    if (
      typeof session.user.id !== "string" ||
      !session.user.id ||
      !isUserRole(session.user.role)
    ) {
      throw new AppError(403, "A valid account role is required", {
        code: "FORBIDDEN",
      });
    }

    const name =
      typeof session.user.name === "string" ? session.user.name.trim() : "";
    const email =
      typeof session.user.email === "string" ? session.user.email.trim() : "";
    const phoneNumber =
      typeof session.user.phoneNumber === "string"
        ? session.user.phoneNumber.trim()
        : "";

    req.user = {
      id: session.user.id,
      role: session.user.role,
      ...(name ? { name } : {}),
      ...(email ? { email } : {}),
      ...(phoneNumber ? { phoneNumber } : {}),
    };
    next();
  });

  const verifyRole = (role: UserRole): RequestHandler => (req, _res, next) => {
    if (!req.user) {
      return next(new AppError(401, "Authentication required", { code: "AUTH_REQUIRED" }));
    }

    if (req.user.role !== role) {
      return next(new AppError(403, "Insufficient permissions", { code: "FORBIDDEN" }));
    }

    next();
  };

  return {
    verifyToken,
    verifyCustomer: verifyRole("customer"),
    verifyOperator: verifyRole("operator"),
    verifyAdmin: verifyRole("admin"),
  };
};
