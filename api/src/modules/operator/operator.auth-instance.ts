import { auth } from "../../config/auth.js";
import { createOperatorAuthGateway } from "./operator.auth.js";
import type { OperatorBetterAuthApi } from "./operator.interface.js";

// The Admin Plugin's inferred role type is limited to its default roles even
// though the shared configuration registers `operator` and `customer`.
export const operatorAuthGateway = createOperatorAuthGateway(
  auth.api as unknown as OperatorBetterAuthApi,
);
