import "server-only";

import { getFetch } from "@/lib/core/server-session";
import type {
  Operator,
  OperatorApiResponse,
  OperatorListParams,
  OperatorListResult,
} from "@/types/operator";

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const isNullableString = (value: unknown): value is string | null =>
  value === null || typeof value === "string";

export const isOperator = (value: unknown): value is Operator =>
  isRecord(value) &&
  typeof value.id === "string" &&
  typeof value.name === "string" &&
  typeof value.email === "string" &&
  isNullableString(value.phoneNumber) &&
  value.role === "operator" &&
  (value.status === "active" || value.status === "banned") &&
  typeof value.isActive === "boolean" &&
  isNullableString(value.createdAt) &&
  isNullableString(value.updatedAt);

const isOperatorListResult = (value: unknown): value is OperatorListResult => {
  if (!isRecord(value) || !Array.isArray(value.operators)) {
    return false;
  }

  if (!value.operators.every(isOperator)) {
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

const isApiResponse = (value: unknown): value is OperatorApiResponse<unknown> =>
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

export class OperatorApiError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "OperatorApiError";
    this.status = status;
  }
}

export class OperatorNotFoundError extends Error {
  constructor(message = "Operator not found") {
    super(message);
    this.name = "OperatorNotFoundError";
  }
}

export const buildOperatorApiUrl = (
  path: string,
  query?: URLSearchParams,
): string => {
  const apiBaseUrl = process.env.NEXT_PUBLIC_AUTH_URL?.trim();
  if (!apiBaseUrl) {
    throw new Error("Operator API is not configured.");
  }

  try {
    const url = new URL(path, apiBaseUrl);
    query?.forEach((value, key) => {
      url.searchParams.append(key, value);
    });
    return url.toString();
  } catch {
    throw new Error("Operator API is not configured.");
  }
};

export const getOperators = async (
  params: OperatorListParams = {},
): Promise<OperatorListResult> => {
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
  if (params.status) {
    query.set("status", params.status);
  }

  const response = await getFetch(
    buildOperatorApiUrl("/api/v1/admin/operators", query),
  );

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw new OperatorApiError(
      response.status,
      "Unable to load operators. Please try again.",
    );
  }

  if (!response.ok || !isApiResponse(payload) || !payload.success) {
    throw new OperatorApiError(
      response.status,
      readErrorMessage(payload, "Unable to load operators. Please try again."),
    );
  }

  if (!isOperatorListResult(payload.data)) {
    throw new OperatorApiError(
      response.status,
      "The Operator service returned an unexpected response.",
    );
  }

  return payload.data;
};

export const getOperator = async (operatorId: string): Promise<Operator> => {
  const id = operatorId.trim();
  if (!id) {
    throw new OperatorNotFoundError();
  }

  const response = await getFetch(
    buildOperatorApiUrl(
      `/api/v1/admin/operators/${encodeURIComponent(id)}`,
    ),
  );

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw new OperatorApiError(
      response.status,
      "Unable to load the Operator. Please try again.",
    );
  }

  if (response.status === 404) {
    throw new OperatorNotFoundError(
      readErrorMessage(payload, "Operator not found"),
    );
  }

  if (!response.ok || !isApiResponse(payload) || !payload.success) {
    throw new OperatorApiError(
      response.status,
      readErrorMessage(payload, "Unable to load the Operator. Please try again."),
    );
  }

  if (!isOperator(payload.data)) {
    throw new OperatorApiError(
      response.status,
      "The Operator service returned an unexpected response.",
    );
  }

  return payload.data;
};
