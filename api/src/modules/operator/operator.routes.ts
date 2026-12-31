import { Router, type RequestHandler } from "express";

export interface OperatorRouteDependencies {
  verifyToken: RequestHandler;
  verifyAdmin: RequestHandler;
  createOperator: RequestHandler;
  convertCustomer: RequestHandler;
  listOperators: RequestHandler;
  getOperator: RequestHandler;
  updateOperator: RequestHandler;
  deactivateOperator?: RequestHandler;
}

export const createOperatorRouter = (
  dependencies: OperatorRouteDependencies,
) => {
  const router = Router();

  router.post(
    "/convert",
    dependencies.verifyToken,
    dependencies.verifyAdmin,
    dependencies.convertCustomer,
  );
  router.post(
    "/",
    dependencies.verifyToken,
    dependencies.verifyAdmin,
    dependencies.createOperator,
  );
  router.get(
    "/",
    dependencies.verifyToken,
    dependencies.verifyAdmin,
    dependencies.listOperators,
  );
  router.get(
    "/:operatorId",
    dependencies.verifyToken,
    dependencies.verifyAdmin,
    dependencies.getOperator,
  );
  router.patch(
    "/:operatorId",
    dependencies.verifyToken,
    dependencies.verifyAdmin,
    dependencies.updateOperator,
  );
  if (dependencies.deactivateOperator) {
    router.patch(
      "/:operatorId/deactivate",
      dependencies.verifyToken,
      dependencies.verifyAdmin,
      dependencies.deactivateOperator,
    );
  }

  return router;
};
