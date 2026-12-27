import { Router, type RequestHandler } from "express";

export interface CategoryRouteDependencies {
  verifyToken: RequestHandler;
  verifyAdmin: RequestHandler;
  imageUpload: RequestHandler;
  optionalImageUpload: RequestHandler;
  createCategory: RequestHandler;
  updateCategory: RequestHandler;
  deleteCategory: RequestHandler;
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
  router.patch(
    "/:id",
    dependencies.verifyToken,
    dependencies.verifyAdmin,
    dependencies.optionalImageUpload,
    dependencies.updateCategory,
  );
  router.delete(
    "/:id",
    dependencies.verifyToken,
    dependencies.verifyAdmin,
    dependencies.deleteCategory,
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
