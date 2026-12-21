import { Router } from "express";
import { verifyAdmin, verifyToken } from "../middleware/auth-guards.js";
import { imageUpload } from "../middleware/image-upload.js";
import {
  createCategoryController,
  getActiveCategoriesController,
  getAllCategoriesController,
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
    createCategory: createCategoryController,
    getAllCategories: getAllCategoriesController,
  }),
);

export default router;
