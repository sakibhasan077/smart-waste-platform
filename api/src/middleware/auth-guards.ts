import { auth } from "../config/auth.js";
import { createAuthMiddleware } from "./auth.js";

export const {
  verifyToken,
  verifyCustomer,
  verifyOperator,
  verifyAdmin,
} = createAuthMiddleware(auth);
