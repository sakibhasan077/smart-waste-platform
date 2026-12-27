import type { RequestHandler } from "express";
import AppError from "../../errors/AppError.js";
import catchAsync from "../../utils/catchAsync.js";
import sendResponse from "../../utils/sendResponse.js";
import {
  createCategory,
  deleteCategory,
  getActiveCategories,
  getAllCategories,
  updateCategory,
} from "./category.service.js";

export const createCategoryController: RequestHandler = catchAsync(
  async (req, res) => {
    if (!req.file) {
      throw new AppError(400, "Image file is required");
    }

    const category = await createCategory(req.body, req.file.buffer);
    sendResponse(res, {
      statusCode: 201,
      success: true,
      message: "Category created successfully",
      data: category,
    });
  },
);

export const updateCategoryController: RequestHandler = catchAsync(
  async (req, res) => {
    const categoryId = typeof req.params.id === "string" ? req.params.id : "";
    const category = await updateCategory(categoryId, req.body, {
      isMultipart: Boolean(req.is("multipart/form-data")),
      ...(req.file ? { imageBuffer: req.file.buffer } : {}),
    });
    sendResponse(res, {
      statusCode: 200,
      success: true,
      message: "Category updated successfully",
      data: category,
    });
  },
);

export const deleteCategoryController: RequestHandler = catchAsync(
  async (req, res) => {
    const categoryId = typeof req.params.id === "string" ? req.params.id : "";
    const category = await deleteCategory(categoryId);
    sendResponse(res, {
      statusCode: 200,
      success: true,
      message:
        "Category deactivated; permanent deletion is unavailable until collection usage can be verified.",
      data: category,
    });
  },
);

export const getAllCategoriesController: RequestHandler = catchAsync(
  async (_req, res) => {
    const categories = await getAllCategories();
    sendResponse(res, {
      statusCode: 200,
      success: true,
      message: "Categories retrieved successfully",
      data: categories,
    });
  },
);

export const getActiveCategoriesController: RequestHandler = catchAsync(
  async (_req, res) => {
    const categories = await getActiveCategories();
    sendResponse(res, {
      statusCode: 200,
      success: true,
      message: "Active categories retrieved successfully",
      data: categories,
    });
  },
);
