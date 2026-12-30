"use server";

import { revalidatePath } from "next/cache";
import { getToken, requiredRole } from "@/lib/core/server-session";
import {
  buildServiceAreaApiUrl,
  isServiceArea,
} from "@/lib/services/service-area-service";
import type {
  CreateServiceAreaPayload,
  ServiceAreaApiResponse,
  ServiceAreaMutationResult,
  UpdateServiceAreaPayload,
} from "@/types/service-area";
import {
  createServiceAreaSchema,
  updateServiceAreaSchema,
} from "./service-area-schema";

const OBJECT_ID_PATTERN = /^[0-9a-fA-F]{24}$/;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const isApiResponse = (
  value: unknown,
): value is ServiceAreaApiResponse<unknown> =>
  isRecord(value) &&
  typeof value.message === "string" &&
  (value.success === true
    ? Object.hasOwn(value, "data")
    : value.success === false);

const readErrorMessage = (
  payload: unknown,
  status: number,
  fallback: string,
): string => {
  if (status === 401) {
    return "Your session has expired. Please sign in again.";
  }
  if (status === 403) {
    return "You do not have permission to manage collection areas.";
  }
  if (status === 404) {
    return "This collection area no longer exists. Refresh the list and try again.";
  }
  if (status === 409) {
    return "A collection area with this name already exists in this city or district.";
  }
  if (status < 500 && isRecord(payload) && typeof payload.message === "string") {
    const message = payload.message.trim();
    if (message) {
      return message;
    }
  }
  return fallback;
};

const sendServiceAreaMutation = async ({
  method,
  path,
  body,
  fallbackMessage,
}: {
  method: "POST" | "PATCH";
  path: string;
  body: unknown;
  fallbackMessage: string;
}): Promise<ServiceAreaMutationResult> => {
  const token = await getToken();

  let endpoint: string;
  try {
    endpoint = buildServiceAreaApiUrl(path);
  } catch {
    return {
      success: false,
      message: "Collection area service is unavailable. Please try again.",
    };
  }

  let response: Response;
  try {
    response = await fetch(endpoint, {
      method,
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
      cache: "no-store",
    });
  } catch {
    return {
      success: false,
      message: "Unable to reach the collection area service. Please try again.",
    };
  }

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    return {
      success: false,
      message: "The collection area service returned an unexpected response.",
    };
  }

  if (!response.ok || !isApiResponse(payload) || !payload.success) {
    return {
      success: false,
      message: readErrorMessage(payload, response.status, fallbackMessage),
    };
  }

  if (!isServiceArea(payload.data)) {
    return {
      success: false,
      message: "The collection area service returned an unexpected response.",
    };
  }

  return {
    success: true,
    message: payload.message,
    data: payload.data,
  };
};

export async function createServiceAreaAction(
  input: CreateServiceAreaPayload,
): Promise<ServiceAreaMutationResult> {
  await requiredRole("admin");

  const parsed = createServiceAreaSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      message:
        parsed.error.issues[0]?.message ??
        "Enter valid collection area details.",
    };
  }

  const result = await sendServiceAreaMutation({
    method: "POST",
    path: "/api/v1/admin/service-areas",
    body: {
      name: parsed.data.name,
      cityOrDistrict: parsed.data.cityOrDistrict,
      description: parsed.data.description,
      isActive: parsed.data.isActive,
    },
    fallbackMessage: "Unable to create the collection area. Please try again.",
  });

  if (result.success) {
    revalidatePath("/admin/areas");
  }

  return result;
}

export async function updateServiceAreaAction(
  areaId: string,
  input: UpdateServiceAreaPayload,
): Promise<ServiceAreaMutationResult> {
  await requiredRole("admin");

  if (typeof areaId !== "string" || !OBJECT_ID_PATTERN.test(areaId.trim())) {
    return {
      success: false,
      message: "Collection area details are invalid. Please try again.",
    };
  }

  const parsed = updateServiceAreaSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      message:
        parsed.error.issues[0]?.message ??
        "Enter valid collection area details.",
    };
  }

  const id = areaId.trim();
  const result = await sendServiceAreaMutation({
    method: "PATCH",
    path: `/api/v1/admin/service-areas/${encodeURIComponent(id)}`,
    body: {
      name: parsed.data.name,
      cityOrDistrict: parsed.data.cityOrDistrict,
      description: parsed.data.description,
      isActive: parsed.data.isActive,
    },
    fallbackMessage: "Unable to update the collection area. Please try again.",
  });

  if (result.success) {
    revalidatePath("/admin/areas");
  }

  return result;
}
