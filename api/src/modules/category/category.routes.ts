import { Router, type RequestHandler } from "express";

export interface CategoryRouteDependencies {
  verifyToken: RequestHandler;
  verifyAdmin: RequestHandler;
  imageUpload: RequestHandler;
  createCategory: RequestHandler;
  getAllCategories: RequestHandler;
}

export interface PublicCategoryRouteDependencies {
  getActiveCategories: RequestHandler;
}

export const createCategoryRouter = (
  dependencies: CategoryRouteDependencies,
) => {
  const router = Router();
  router.get(
    "/",
    dependencies.verifyToken,
    dependencies.verifyAdmin,
    dependencies.getAllCategories,
  );
  router.post(
    "/",
    dependencies.verifyToken,
    dependencies.verifyAdmin,
    dependencies.imageUpload,
    dependencies.createCategory,
  );
  return router;
};

export const createPublicCategoryRouter = (
  dependencies: PublicCategoryRouteDependencies,
) => {
  const router = Router();
  router.get("/", dependencies.getActiveCategories);
  return router;
};