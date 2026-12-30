import "server-only";

import { getFetch } from "@/lib/core/server-session";
import type {
  PublicServiceArea,
  ServiceArea,
  ServiceAreaApiResponse,
  ServiceAreaListParams,
  ServiceAreaListResult,
} from "@/types/service-area";

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const isOptionalString = (value: unknown): value is string | undefined =>
  value === undefined || typeof value === "string";

export const isServiceArea = (value: unknown): value is ServiceArea =>
  isRecord(value) &&
  typeof value._id === "string" &&
  typeof value.name === "string" &&
  typeof value.cityOrDistrict === "string" &&
  typeof value.description === "string" &&
  typeof value.isActive === "boolean" &&
  isOptionalString(value.createdAt) &&
  isOptionalString(value.updatedAt);

export const isPublicServiceArea = (
  value: unknown,
): value is PublicServiceArea =>
  isRecord(value) &&
  typeof value._id === "string" &&
  typeof value.name === "string" &&
  typeof value.cityOrDistrict === "string" &&
  typeof value.description === "string";

const isServiceAreaListResult = (
  value: unknown,
): value is ServiceAreaListResult => {
  if (!isRecord(value) || !Array.isArray(value.serviceAreas)) {
    return false;
  }

  if (!value.serviceAreas.every(isServiceArea)) {
    return false;
  }

  const { pagination } = value;
  return (
    isRecord(pagination) &&
    typeof pagination.page === "number" &&
    Number.isSafeInteger(pagination.page) &&
    pagination.page >= 1 &&
    typeof pagination.limit === "number" &&
    Number.isSafeInteger(pagination.limit) &&
    pagination.limit >= 1 &&
    typeof pagination.total === "number" &&
    Number.isSafeInteger(pagination.total) &&
    pagination.total >= 0 &&
    typeof pagination.totalPages === "number" &&
    Number.isSafeInteger(pagination.totalPages) &&
    pagination.totalPages >= 0
  );
};

const isApiResponse = (
  value: unknown,
): value is ServiceAreaApiResponse<unknown> =>
  isRecord(value) &&
  typeof value.message === "string" &&
  (value.success === true
    ? Object.hasOwn(value, "data")
    : value.success === false);

const readErrorMessage = (payload: unknown, fallback: string): string => {
  if (isRecord(payload) && typeof payload.message === "string") {
    const message = payload.message.trim();
    if (message) {
      return message;
    }
  }
  return fallback;
};

export class ServiceAreaApiError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "ServiceAreaApiError";
    this.status = status;
  }
}

export const buildServiceAreaApiUrl = (
  path: string,
  query?: URLSearchParams,
): string => {
  const apiBaseUrl = process.env.NEXT_PUBLIC_AUTH_URL?.trim();
  if (!apiBaseUrl) {
    throw new Error("Collection area API is not configured.");
  }

  try {
    const url = new URL(path, apiBaseUrl);
    query?.forEach((value, key) => {
      url.searchParams.append(key, value);
    });
    return url.toString();
  } catch {
    throw new Error("Collection area API is not configured.");
  }
};

export const getAdminServiceAreas = async (
  params: ServiceAreaListParams = {},
): Promise<ServiceAreaListResult> => {
  const query = new URLSearchParams();
  if (params.page !== undefined) {
    query.set("page", String(params.page));
  }
  if (params.limit !== undefined) {
    query.set("limit", String(params.limit));
  }
  if (params.search) {
    query.set("search", params.search);
  }
  if (params.isActive !== undefined) {
    query.set("isActive", params.isActive ? "true" : "false");
  }

  const response = await getFetch(
    buildServiceAreaApiUrl("/api/v1/admin/service-areas", query),
  );

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw new ServiceAreaApiError(
      response.status,
      "Unable to load collection areas. Please try again.",
    );
  }

  if (!response.ok || !isApiResponse(payload) || !payload.success) {
    throw new ServiceAreaApiError(
      response.status,
      readErrorMessage(
        payload,
        "Unable to load collection areas. Please try again.",
      ),
    );
  }

  if (!isServiceAreaListResult(payload.data)) {
    throw new ServiceAreaApiError(
      response.status,
      "The collection area service returned an unexpected response.",
    );
  }

  return payload.data;
};

export const getPublicServiceAreas = async (): Promise<
  PublicServiceArea[]
> => {
  let endpoint: string;
  try {
    endpoint = buildServiceAreaApiUrl("/api/v1/service-areas");
  } catch {
    throw new ServiceAreaApiError(
      503,
      "Collection area service is unavailable. Please try again.",
    );
  }

  let response: Response;
  try {
    response = await fetch(endpoint, { cache: "no-store" });
  } catch {
    throw new ServiceAreaApiError(
      503,
      "Unable to reach the collection area service. Please try again.",
    );
  }

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw new ServiceAreaApiError(
      response.status,
      "Unable to load collection areas. Please try again.",
    );
  }

  if (!response.ok || !isApiResponse(payload) || !payload.success) {
    throw new ServiceAreaApiError(
      response.status,
      readErrorMessage(
        payload,
        "Unable to load collection areas. Please try again.",
      ),
    );
  }

  if (
    !Array.isArray(payload.data) ||
    !payload.data.every(isPublicServiceArea)
  ) {
    throw new ServiceAreaApiError(
      response.status,
      "The collection area service returned an unexpected response.",
    );
  }

  return payload.data;
};
