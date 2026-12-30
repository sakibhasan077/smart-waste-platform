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

  return router;
};
