import { Router, type RequestHandler } from "express";

export interface ServiceAreaRouteDependencies {
  verifyToken: RequestHandler;
  verifyAdmin: RequestHandler;
  createServiceArea: RequestHandler;
  listServiceAreas: RequestHandler;
  updateServiceArea: RequestHandler;
}

export interface PublicServiceAreaRouteDependencies {
  getActiveServiceAreas: RequestHandler;
}

export const createServiceAreaRouter = (
  dependencies: ServiceAreaRouteDependencies,
) => {
  const router = Router();

  router.get(
    "/",
    dependencies.verifyToken,
    dependencies.verifyAdmin,
    dependencies.listServiceAreas,
  );
  router.post(
    "/",
    dependencies.verifyToken,
    dependencies.verifyAdmin,
    dependencies.createServiceArea,
  );
  router.patch(
    "/:areaId",
    dependencies.verifyToken,
    dependencies.verifyAdmin,
    dependencies.updateServiceArea,
  );

  return router;
};

export const createPublicServiceAreaRouter = (
  dependencies: PublicServiceAreaRouteDependencies,
) => {
  const router = Router();
  router.get("/", dependencies.getActiveServiceAreas);
  return router;
};
