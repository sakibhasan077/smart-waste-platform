import { Router, type RequestHandler } from "express";

export interface CategoryRouteDependencies {
  verifyToken: RequestHandler;
  verifyAdmin: RequestHandler;
  imageUpload: RequestHandler;
  createCategory: RequestHandler;
}

export const createCategoryRouter = (
  dependencies: CategoryRouteDependencies,
) => {
  const router = Router();
  router.post(
    "/",
    dependencies.verifyToken,
    dependencies.verifyAdmin,
    dependencies.imageUpload,
    dependencies.createCategory,
  );
  return router;
};