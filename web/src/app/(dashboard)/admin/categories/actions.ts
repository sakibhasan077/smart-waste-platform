"use server";

import { revalidatePath } from "next/cache";
import { getToken, requiredRole } from "@/lib/core/server-session";
import type {
  ApiResponse,
  Category,
  CategoryCreateResult,
  CategoryDeleteResult,
  CategoryUpdateResult,
} from "@/types/category";

const allowedImageTypes = new Set(["image/jpeg", "image/png", "image/webp"]);
const maxImageSize = 5 * 1024 * 1024;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null;

const isCategory = (value: unknown): value is Category =>
  isRecord(value) &&
  typeof value._id === "string" &&
  typeof value.name === "string" &&
  typeof value.description === "string" &&
  typeof value.image === "string" &&
  typeof value.pricePerKg === "number" &&
  Number.isFinite(value.pricePerKg) &&
  typeof value.isActive === "boolean";

const isApiResponse = (value: unknown): value is ApiResponse<unknown> =>
  isRecord(value) &&
  typeof value.message === "string" &&
  (value.success === true ? Object.hasOwn(value, "data") : value.success === false);

const readText = (formData: FormData, field: string): string | null => {
  const value = formData.get(field);
  return typeof value === "string" ? value : null;
};

export async function createCategoryAction(
  formData: FormData,
): Promise<CategoryCreateResult> {
  await requiredRole("admin");
  const token = await getToken();

  if (!(formData instanceof FormData)) {
    return { success: false, message: "Category details are invalid. Please try again." };
  }

  const name = readText(formData, "name")?.trim();
  const description = readText(formData, "description")?.trim();
  const rawPrice = readText(formData, "pricePerKg");
  const rawIsActive = readText(formData, "isActive");
  const image = formData.get("image");

  if (!name) return { success: false, message: "Enter a category name." };
  if (!description) return { success: false, message: "Enter a description." };

  const pricePerKg = rawPrice === null ? Number.NaN : Number(rawPrice);
  if (!Number.isFinite(pricePerKg) || pricePerKg <= 0) {
    return { success: false, message: "Price per kg must be a positive number." };
  }

  if (rawIsActive !== "true" && rawIsActive !== "false") {
    return { success: false, message: "Choose whether the category is active." };
  }

  if (!(image instanceof File) || image.size === 0) {
    return { success: false, message: "Choose a category image." };
  }
  if (!allowedImageTypes.has(image.type)) {
    return { success: false, message: "Use a JPEG, PNG, or WebP image." };
  }
  if (image.size > maxImageSize) {
    return { success: false, message: "Image must be 5 MB or smaller." };
  }

  const apiBaseUrl = process.env.NEXT_PUBLIC_AUTH_URL?.trim();
  if (!apiBaseUrl) {
    return { success: false, message: "Category service is unavailable. Please try again." };
  }

  let endpoint: string;
  try {
    endpoint = new URL("/api/v1/admin/categories", apiBaseUrl).toString();
  } catch {
    return { success: false, message: "Category service is unavailable. Please try again." };
  }

  const requestData = new FormData();
  requestData.append("name", name);
  requestData.append("description", description);
  requestData.append("pricePerKg", String(pricePerKg));
  requestData.append("isActive", rawIsActive);
  requestData.append("image", image, image.name);

  let response: Response;
  try {
    response = await fetch(endpoint, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
      body: requestData,
      cache: "no-store",
    });
  } catch {
    return { success: false, message: "Unable to reach the category service. Please try again." };
  }

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    return { success: false, message: "The category service returned an unexpected response." };
  }

  if (!response.ok || !isApiResponse(payload) || !payload.success) {
    const message =
      response.status < 500 && isApiResponse(payload) && !payload.success
        ? payload.message
        : "Unable to create the category. Please try again.";
    return { success: false, message };
  }

  if (!isCategory(payload.data)) {
    return { success: false, message: "The category service returned an unexpected response." };
  }

  revalidatePath("/admin/categories");
  return {
    success: true,
    message: payload.message || "Category created successfully.",
    data: payload.data,
  };
}

export async function updateCategoryAction(
  categoryId: string,
  formData: FormData,
): Promise<CategoryUpdateResult> {
  await requiredRole("admin");
  const token = await getToken();

  if (
    typeof categoryId !== "string" ||
    !categoryId.trim() ||
    !(formData instanceof FormData)
  ) {
    return { success: false, message: "Category details are invalid. Please try again." };
  }

  const id = categoryId.trim();
  const name = readText(formData, "name")?.trim();
  const description = readText(formData, "description")?.trim();
  const rawPrice = readText(formData, "pricePerKg");
  const rawIsActive = readText(formData, "isActive");
  const imageEntry = formData.get("image");

  if (!name) return { success: false, message: "Enter a category name." };
  if (!description) return { success: false, message: "Enter a description." };

  const pricePerKg = rawPrice === null ? Number.NaN : Number(rawPrice);
  if (!Number.isFinite(pricePerKg) || pricePerKg <= 0) {
    return { success: false, message: "Price per kg must be a positive number." };
  }

  if (rawIsActive !== "true" && rawIsActive !== "false") {
    return { success: false, message: "Choose whether the category is active." };
  }
  const isActive = rawIsActive === "true";

  let replacementImage: File | null = null;
  if (imageEntry instanceof File && imageEntry.size > 0) {
    if (!allowedImageTypes.has(imageEntry.type)) {
      return { success: false, message: "Use a JPEG, PNG, or WebP image." };
    }
    if (imageEntry.size > maxImageSize) {
      return { success: false, message: "Image must be 5 MB or smaller." };
    }
    replacementImage = imageEntry;
  } else if (imageEntry !== null && !(imageEntry instanceof File)) {
    return { success: false, message: "Choose a valid category image." };
  }

  const apiBaseUrl = process.env.NEXT_PUBLIC_AUTH_URL?.trim();
  if (!apiBaseUrl) {
    return { success: false, message: "Category service is unavailable. Please try again." };
  }

  let endpoint: string;
  try {
    endpoint = new URL(
      `/api/v1/admin/categories/${encodeURIComponent(id)}`,
      apiBaseUrl,
    ).toString();
  } catch {
    return { success: false, message: "Category service is unavailable. Please try again." };
  }

  let response: Response;
  try {
    if (replacementImage) {
      const requestData = new FormData();
      requestData.append("name", name);
      requestData.append("description", description);
      requestData.append("pricePerKg", String(pricePerKg));
      requestData.append("isActive", String(isActive));
      requestData.append("image", replacementImage, replacementImage.name);

      response = await fetch(endpoint, {
        method: "PATCH",
        headers: { Authorization: `Bearer ${token}` },
        body: requestData,
        cache: "no-store",
      });
    } else {
      response = await fetch(endpoint, {
        method: "PATCH",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          name,
          description,
          pricePerKg,
          isActive,
        }),
        cache: "no-store",
      });
    }
  } catch {
    return { success: false, message: "Unable to reach the category service. Please try again." };
  }

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    return { success: false, message: "The category service returned an unexpected response." };
  }

  if (!response.ok || !isApiResponse(payload) || !payload.success) {
    const message =
      response.status < 500 && isApiResponse(payload) && !payload.success
        ? payload.message
        : "Unable to update the category. Please try again.";
    return { success: false, message };
  }

  if (!isCategory(payload.data)) {
    return { success: false, message: "The category service returned an unexpected response." };
  }

  revalidatePath("/admin/categories");
  return {
    success: true,
    message: payload.message || "Category updated successfully.",
    data: payload.data,
  };
}

export async function deleteCategoryAction(
  categoryId: string,
): Promise<CategoryDeleteResult> {
  await requiredRole("admin");
  const token = await getToken();

  if (typeof categoryId !== "string" || !categoryId.trim()) {
    return { success: false, message: "Category details are invalid. Please try again." };
  }

  const id = categoryId.trim();
  const apiBaseUrl = process.env.NEXT_PUBLIC_AUTH_URL?.trim();
  if (!apiBaseUrl) {
    return { success: false, message: "Category service is unavailable. Please try again." };
  }

  let endpoint: string;
  try {
    endpoint = new URL(
      `/api/v1/admin/categories/${encodeURIComponent(id)}`,
      apiBaseUrl,
    ).toString();
  } catch {
    return { success: false, message: "Category service is unavailable. Please try again." };
  }

  let response: Response;
  try {
    response = await fetch(endpoint, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    });
  } catch {
    return { success: false, message: "Unable to reach the category service. Please try again." };
  }

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    return { success: false, message: "The category service returned an unexpected response." };
  }

  if (!response.ok || !isApiResponse(payload) || !payload.success) {
    const message =
      response.status < 500 && isApiResponse(payload) && !payload.success
        ? payload.message
        : "Unable to deactivate the category. Please try again.";
    return { success: false, message };
  }

  if (!isCategory(payload.data)) {
    return { success: false, message: "The category service returned an unexpected response." };
  }

  revalidatePath("/admin/categories");
  return {
    success: true,
    message: payload.message || "Category deactivated successfully.",
    data: payload.data,
  };
}
