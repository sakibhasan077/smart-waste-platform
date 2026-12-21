import { Router } from "express";
import { verifyAdmin, verifyToken } from "../middleware/auth-guards.js";
import { imageUpload } from "../middleware/image-upload.js";
import {
  createCategoryController,
  getAllCategoriesController,
} from "../modules/category/category.controller.js";
import { createCategoryRouter } from "../modules/category/category.routes.js";
const router = Router();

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
