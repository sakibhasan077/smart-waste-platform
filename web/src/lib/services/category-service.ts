import "server-only";

import { getFetch } from "@/lib/core/server-session";
import type { ApiResponse, Category, PublicCategory } from "@/types/category";

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null;

const isApiResponse = (value: unknown): value is ApiResponse<unknown> => {
  if (!isRecord(value) || typeof value.message !== "string") {
    return false;
  }

  if (value.success === true) {
    return Object.hasOwn(value, "data");
  }

  return value.success === false;
};

const isCategory = (value: unknown): value is Category =>
  isRecord(value) &&
  typeof value._id === "string" &&
  typeof value.name === "string" &&
  typeof value.description === "string" &&
  typeof value.image === "string" &&
  typeof value.pricePerKg === "number" &&
  Number.isFinite(value.pricePerKg) &&
  typeof value.isActive === "boolean";

const isPublicCategory = (value: unknown): value is PublicCategory =>
  isRecord(value) &&
  typeof value._id === "string" &&
  typeof value.name === "string" &&
  typeof value.description === "string" &&
  typeof value.image === "string" &&
  typeof value.pricePerKg === "number" &&
  Number.isFinite(value.pricePerKg);

const getCategoriesUrl = (path: string): string => {
  const apiBaseUrl = process.env.NEXT_PUBLIC_AUTH_URL?.trim();
  if (!apiBaseUrl) {
    throw new Error("Category API is not configured.");
  }

  try {
    return new URL(path, apiBaseUrl).toString();
  } catch {
    throw new Error("Category API is not configured.");
  }
};

export const getAdminCategories = async (): Promise<Category[]> => {
  const response = await getFetch(getCategoriesUrl("/api/v1/admin/categories"));

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw new Error("Unable to load categories. Please try again.");
  }

  if (!response.ok || !isApiResponse(payload) || !payload.success) {
    throw new Error("Unable to load categories. Please try again.");
  }

  if (!Array.isArray(payload.data) || !payload.data.every(isCategory)) {
    throw new Error("Unable to load categories. Please try again.");
  }

  return payload.data;
};

export const getPublicCategories = async (): Promise<PublicCategory[]> => {
  let response: Response;
  try {
    response = await fetch(getCategoriesUrl("/api/v1/categories"), {
      cache: "no-store",
    });
  } catch {
    throw new Error("Unable to load categories. Please try again.");
  }

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw new Error("Unable to load categories. Please try again.");
  }

  if (!response.ok || !isApiResponse(payload) || !payload.success) {
    throw new Error("Unable to load categories. Please try again.");
  }

  if (!Array.isArray(payload.data) || !payload.data.every(isPublicCategory)) {
    throw new Error("Unable to load categories. Please try again.");
  }

  return payload.data;
};
