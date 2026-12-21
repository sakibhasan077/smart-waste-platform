import AppError from "../../errors/AppError.js";
import CategoryModel from "./category.model.js";
import type {
  Category,
  CategoryCreateInput,
  CategoryDocument,
} from "./category.interface.js";
import { uploadImageToImgBB } from "../../services/imgbb.service.js";

interface CategoryServiceDependencies {
  uploadImage: (imageBuffer: Buffer) => Promise<string>;
  saveCategory: (category: Category) => Promise<CategoryDocument>;
}

const defaultDependencies: CategoryServiceDependencies = {
  uploadImage: uploadImageToImgBB,
  saveCategory: (category) => CategoryModel.create(category),
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null;

const normalizeInput = (input: unknown): CategoryCreateInput => {
  if (!isRecord(input)) {
    throw new AppError(400, "Category details are required");
  }

  const name = typeof input.name === "string" ? input.name.trim() : "";
  if (!name) {
    throw new AppError(400, "name is required");
  }

  const description =
    typeof input.description === "string" ? input.description.trim() : "";
  if (!description) {
    throw new AppError(400, "description is required");
  }

  const rawPrice = input.pricePerKg;
  const pricePerKg =
    typeof rawPrice === "number"
      ? rawPrice
      : typeof rawPrice === "string" && rawPrice.trim()
        ? Number(rawPrice.trim())
        : Number.NaN;

  if (!Number.isFinite(pricePerKg) || pricePerKg <= 0) {
    throw new AppError(400, "pricePerKg must be a positive number");
  }

  return { name, description, pricePerKg };
};

export const createCategoryService = (
  dependencies: CategoryServiceDependencies = defaultDependencies,
) => {
  return async (
    input: unknown,
    imageBuffer: Buffer,
  ): Promise<CategoryDocument> => {
    const categoryInput = normalizeInput(input);
    if (!Buffer.isBuffer(imageBuffer) || imageBuffer.length === 0) {
      throw new AppError(400, "Image file is required");
    }

    const imageUrl = await dependencies.uploadImage(imageBuffer);
    const category: Category = {
      ...categoryInput,
      image: imageUrl,
      isActive: true,
    };

    try {
      return await dependencies.saveCategory(category);
    } catch {
      throw new AppError(500, "Failed to save category");
    }
  };
};

export const createCategory = createCategoryService();

export const createGetAllCategoriesService = (
  findAllCategories: () => Promise<CategoryDocument[]> = () =>
    CategoryModel.find()
      .select("_id name description image pricePerKg isActive")
      .exec(),
) => {
  return async (): Promise<CategoryDocument[]> => {
    try {
      return await findAllCategories();
    } catch {
      throw new AppError(500, "Failed to retrieve categories");
    }
  };
};

export const getAllCategories = createGetAllCategoriesService();