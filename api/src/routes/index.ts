import { Router } from "express";
import { verifyAdmin, verifyToken } from "../middleware/auth-guards.js";
import { imageUpload, optionalImageUpload } from "../middleware/image-upload.js";
import {
  createCategoryController,
  deleteCategoryController,
  getActiveCategoriesController,
  getAllCategoriesController,
  updateCategoryController,
} from "../modules/category/category.controller.js";
import {
  createCategoryRouter,
  createPublicCategoryRouter,
} from "../modules/category/category.routes.js";
const router = Router();

router.use(
  "/categories",
  createPublicCategoryRouter({
    getActiveCategories: getActiveCategoriesController,
  }),
);

router.use(
  "/admin/categories",
  createCategoryRouter({
    verifyToken,
    verifyAdmin,
    imageUpload,
    optionalImageUpload,
    createCategory: createCategoryController,
    deleteCategory: deleteCategoryController,
    updateCategory: updateCategoryController,
    getAllCategories: getAllCategoriesController,
  }),
);

export default router;
