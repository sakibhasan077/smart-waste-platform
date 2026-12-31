import { Router, type RequestHandler } from "express";

export interface CollectionRequestRouteDependencies {
  verifyToken: RequestHandler;
  verifyCustomer: RequestHandler;
  imageUpload: RequestHandler;
  previewRequest: RequestHandler;
  uploadImage: RequestHandler;
  createRequest: RequestHandler;
}

export interface AdminCollectionRequestRouteDependencies {
  verifyToken: RequestHandler;
  verifyAdmin: RequestHandler;
  listRequests: RequestHandler;
  getRequest: RequestHandler;
  approveRequest?: RequestHandler;
  scheduleRequest?: RequestHandler;
  reassignRequest?: RequestHandler;
  rejectRequest?: RequestHandler;
  retryNotifications?: RequestHandler;
}

export const createCollectionRequestRouter = (
  dependencies: CollectionRequestRouteDependencies,
) => {
  const router = Router();

  router.post(
    "/preview",
    dependencies.verifyToken,
    dependencies.verifyCustomer,
    dependencies.previewRequest,
  );
  router.post(
    "/images",
    dependencies.verifyToken,
    dependencies.verifyCustomer,
    dependencies.imageUpload,
    dependencies.uploadImage,
  );
  router.post(
    "/",
    dependencies.verifyToken,
    dependencies.verifyCustomer,
    dependencies.createRequest,
  );

  return router;
};

export const createAdminCollectionRequestRouter = (
  dependencies: AdminCollectionRequestRouteDependencies,
) => {
  const router = Router();

  router.get(
    "/",
    dependencies.verifyToken,
    dependencies.verifyAdmin,
    dependencies.listRequests,
  );
  router.get(
    "/:requestId",
    dependencies.verifyToken,
    dependencies.verifyAdmin,
    dependencies.getRequest,
  );
  if (dependencies.approveRequest) {
    router.post(
      "/:requestId/approve",
      dependencies.verifyToken,
      dependencies.verifyAdmin,
      dependencies.approveRequest,
    );
  }
  if (dependencies.scheduleRequest) {
    router.post(
      "/:requestId/schedule",
      dependencies.verifyToken,
      dependencies.verifyAdmin,
      dependencies.scheduleRequest,
    );
  }
  if (dependencies.reassignRequest) {
    router.post(
      "/:requestId/reassign",
      dependencies.verifyToken,
      dependencies.verifyAdmin,
      dependencies.reassignRequest,
    );
  }
  if (dependencies.rejectRequest) {
    router.post(
      "/:requestId/reject",
      dependencies.verifyToken,
      dependencies.verifyAdmin,
      dependencies.rejectRequest,
    );
  }
  if (dependencies.retryNotifications) {
    router.post(
      "/:requestId/notifications/retry",
      dependencies.verifyToken,
      dependencies.verifyAdmin,
      dependencies.retryNotifications,
    );
  }

  return router;
};

export const createOperatorCollectionRequestRouter = (dependencies: {
  verifyToken: RequestHandler;
  verifyOperator: RequestHandler;
  startCollection: RequestHandler;
}) => {
  const router = Router();
  router.post(
    "/:requestId/start",
    dependencies.verifyToken,
    dependencies.verifyOperator,
    dependencies.startCollection,
  );
  return router;
};
