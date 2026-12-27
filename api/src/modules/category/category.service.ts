import mongoose from "mongoose";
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

  let isActive = true;
  if (Object.hasOwn(input, "isActive")) {
    if (input.isActive !== "true" && input.isActive !== "false") {
      throw new AppError(400, "isActive must be 'true' or 'false'");
    }
    isActive = input.isActive === "true";
  }

  return { name, description, pricePerKg, isActive };
};

const categoryListFields = "_id name description image pricePerKg";

const retrieveCategories = async (
  findCategories: () => Promise<CategoryDocument[]>,
): Promise<CategoryDocument[]> => {
  try {
    return await findCategories();
  } catch {
    throw new AppError(500, "Failed to retrieve categories");
  }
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
    };

    try {
      return await dependencies.saveCategory(category);
    } catch {
      throw new AppError(500, "Failed to save category");
    }
  };
};

export const createCategory = createCategoryService();

interface CategoryUpdateServiceDependencies {
  findCategoryById: (id: string) => Promise<CategoryDocument | null>;
  uploadImage: (imageBuffer: Buffer) => Promise<string>;
  saveCategory: (category: CategoryDocument) => Promise<CategoryDocument>;
}

interface CategoryUpdateOptions {
  isMultipart: boolean;
  imageBuffer?: Buffer;
}

const defaultCategoryUpdateDependencies: CategoryUpdateServiceDependencies = {
  findCategoryById: (id) => CategoryModel.findById(id).exec(),
  uploadImage: uploadImageToImgBB,
  saveCategory: (category) => category.save(),
};

const categoryUpdateFields = new Set([
  "name",
  "description",
  "pricePerKg",
  "isActive",
]);

const normalizeCategoryUpdate = (
  input: unknown,
  isMultipart: boolean,
): Partial<Category> => {
  if (!isRecord(input)) {
    throw new AppError(400, "Category update details are required");
  }

  for (const field of Object.keys(input)) {
    if (!categoryUpdateFields.has(field)) {
      throw new AppError(400, `Unsupported category field: ${field}`);
    }
  }

  const update: Partial<Category> = {};

  if (Object.hasOwn(input, "name")) {
    if (typeof input.name !== "string" || !input.name.trim()) {
      throw new AppError(400, "name must be a non-empty string");
    }
    update.name = input.name.trim();
  }

  if (Object.hasOwn(input, "description")) {
    if (typeof input.description !== "string" || !input.description.trim()) {
      throw new AppError(400, "description must be a non-empty string");
    }
    update.description = input.description.trim();
  }

  if (Object.hasOwn(input, "pricePerKg")) {
    const rawPrice = input.pricePerKg;
    let pricePerKg: number;
    if (isMultipart && typeof rawPrice === "string" && rawPrice.trim()) {
      pricePerKg = Number(rawPrice.trim());
    } else if (!isMultipart && typeof rawPrice === "number") {
      pricePerKg = rawPrice;
    } else {
      throw new AppError(400, "pricePerKg must be a positive number");
    }

    if (!Number.isFinite(pricePerKg) || pricePerKg <= 0) {
      throw new AppError(400, "pricePerKg must be a positive number");
    }
    update.pricePerKg = pricePerKg;
  }

  if (Object.hasOwn(input, "isActive")) {
    const rawIsActive = input.isActive;
    if (isMultipart) {
      if (rawIsActive !== "true" && rawIsActive !== "false") {
        throw new AppError(400, "isActive must be 'true' or 'false'");
      }
      update.isActive = rawIsActive === "true";
    } else {
      if (typeof rawIsActive !== "boolean") {
        throw new AppError(400, "isActive must be a boolean");
      }
      update.isActive = rawIsActive;
    }
  }

  return update;
};

export const createUpdateCategoryService = (
  dependencies: CategoryUpdateServiceDependencies =
    defaultCategoryUpdateDependencies,
) => {
  return async (
    id: string,
    input: unknown,
    options: CategoryUpdateOptions,
  ): Promise<CategoryDocument> => {
    if (!mongoose.isValidObjectId(id)) {
      throw new AppError(400, "Invalid category ID");
    }

    const update = normalizeCategoryUpdate(input, options.isMultipart);
    const hasImage = options.imageBuffer !== undefined;
    if (Object.keys(update).length === 0 && !hasImage) {
      throw new AppError(400, "At least one category field or image is required");
    }
    if (
      hasImage &&
      (!Buffer.isBuffer(options.imageBuffer) || options.imageBuffer.length === 0)
    ) {
      throw new AppError(400, "Image file is required");
    }

    let category: CategoryDocument | null;
    try {
      category = await dependencies.findCategoryById(id);
    } catch (error) {
      if (error instanceof AppError) {
        throw error;
      }
      throw new AppError(500, "Failed to update category");
    }
    if (!category) {
      throw new AppError(404, "Category not found");
    }

    let imageUrl: string | undefined;
    if (options.imageBuffer) {
      imageUrl = await dependencies.uploadImage(options.imageBuffer);
    }

    try {
      category.set({ ...update, ...(imageUrl ? { image: imageUrl } : {}) });
      return await dependencies.saveCategory(category);
    } catch (error) {
      if (error instanceof AppError) {
        throw error;
      }
      throw new AppError(500, "Failed to update category");
    }
  };
};

export const updateCategory = createUpdateCategoryService();

interface CategoryDeleteServiceDependencies {
  findCategoryById: (id: string) => Promise<CategoryDocument | null>;
  saveCategory: (category: CategoryDocument) => Promise<CategoryDocument>;
}

const defaultCategoryDeleteDependencies: CategoryDeleteServiceDependencies = {
  findCategoryById: (id) => CategoryModel.findById(id).exec(),
  saveCategory: (category) => category.save(),
};

export const createDeleteCategoryService = (
  dependencies: CategoryDeleteServiceDependencies =
    defaultCategoryDeleteDependencies,
) => {
  return async (id: string): Promise<CategoryDocument> => {
    if (!mongoose.isValidObjectId(id)) {
      throw new AppError(400, "Invalid category ID");
    }

    let category: CategoryDocument | null;
    try {
      category = await dependencies.findCategoryById(id);
    } catch (error) {
      if (error instanceof AppError) {
        throw error;
      }
      throw new AppError(500, "Failed to deactivate category");
    }

    if (!category) {
      throw new AppError(404, "Category not found");
    }

    category.isActive = false;
    try {
      return await dependencies.saveCategory(category);
    } catch (error) {
      if (error instanceof AppError) {
        throw error;
      }
      throw new AppError(500, "Failed to deactivate category");
    }
  };
};

export const deleteCategory = createDeleteCategoryService();

export const createGetAllCategoriesService = (
  findAllCategories: () => Promise<CategoryDocument[]> = () =>
    CategoryModel.find()
      .select(`${categoryListFields} isActive`)
      .exec(),
) => {
  return async (): Promise<CategoryDocument[]> => {
    return retrieveCategories(findAllCategories);
  };
};

export const getAllCategories = createGetAllCategoriesService();

export const createGetActiveCategoriesService = (
  findActiveCategories: (
    filter: { isActive: true },
    fields: string,
  ) => Promise<CategoryDocument[]> = (filter, fields) =>
    CategoryModel.find(filter).select(fields).exec(),
) => {
  return async (): Promise<CategoryDocument[]> => {
    return retrieveCategories(() =>
      findActiveCategories({ isActive: true }, categoryListFields),
    );
  };
};

export const getActiveCategories = createGetActiveCategoriesService();
