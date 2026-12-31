"use server";

import { revalidatePath } from "next/cache";
import { getToken, requiredRole } from "@/lib/core/server-session";
import {
  buildCollectionRequestApiUrl,
  isCollectionRequestApiResponse,
  readCollectionRequestApiError,
} from "@/lib/services/collection-request-service";
import {
  getOperators,
  OperatorApiError,
} from "@/lib/services/operator-service";
import type { OperatorListResult } from "@/types/operator";

const isNextControlFlowError = (error: unknown): boolean => {
  const digest =
    typeof error === "object" && error !== null && "digest" in error
      ? (error as { digest?: unknown }).digest
      : undefined;
  return (
    typeof digest === "string" &&
    (digest.startsWith("NEXT_REDIRECT") || digest.startsWith("NEXT_NOT_FOUND"))
  );
};

export type ApproveAssignResult =
  | { success: true; message: string }
  | { success: false; message: string; code?: string; status?: number };

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const readErrorMessage = (
  payload: unknown,
  status: number,
  fallback: string,
  forbiddenMessage = "You do not have permission to approve collection requests.",
): string => {
  if (status === 401) {
    return "Your session has expired. Please sign in again.";
  }
  if (status === 403) {
    return forbiddenMessage;
  }
  if (isRecord(payload) && typeof payload.message === "string") {
    const message = payload.message.trim();
    if (message) {
      return message;
    }
  }
  return fallback;
};

export async function approveAndAssignRequestAction(
  requestId: string,
  operatorId: string,
): Promise<ApproveAssignResult> {
  await requiredRole("admin");

  const id = typeof requestId === "string" ? requestId.trim() : "";
  const selectedOperatorId =
    typeof operatorId === "string" ? operatorId.trim() : "";

  if (!id) {
    return { success: false, message: "Request details are invalid. Please refresh and try again." };
  }
  if (!selectedOperatorId) {
    return { success: false, message: "Select an active Operator before approving." };
  }

  const token = await getToken();

  let endpoint: string;
  try {
    endpoint = buildCollectionRequestApiUrl(
      `/api/v1/admin/collection-requests/${encodeURIComponent(id)}/approve`,
    );
  } catch {
    return {
      success: false,
      message: "Collection request service is unavailable. Please try again.",
    };
  }

  let response: Response;
  try {
    response = await fetch(endpoint, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ operatorId: selectedOperatorId }),
      cache: "no-store",
    });
  } catch {
    return {
      success: false,
      message: "Unable to reach the collection request service. Please try again.",
    };
  }

  let payload: unknown = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  if (response.ok && isCollectionRequestApiResponse(payload) && payload.success) {
    revalidatePath("/admin/requests");
    revalidatePath(`/admin/requests/${id}`);
    return {
      success: true,
      message: payload.message || "Collection request approved and assigned successfully.",
    };
  }

  const apiError = readCollectionRequestApiError(payload);
  const code = apiError.code;
  const status = response.status;

  if (status === 409) {
    const message =
      code === "OPERATOR_INACTIVE"
        ? "The selected Operator is no longer active. Refresh and choose an active Operator."
        : apiError.message ||
          "This request or Operator may have changed. Refresh and review the latest state before trying again.";
    return { success: false, status, code, message };
  }

  if (status === 503) {
    return {
      success: false,
      status,
      code,
      message:
        apiError.message ||
        "Operator verification is temporarily unavailable. Please try again in a moment.",
    };
  }

  if (status === 400 || status === 404) {
    return {
      success: false,
      status,
      code,
      message:
        apiError.message ||
        (status === 404
          ? "The collection request or Operator could not be found. Refresh and try again."
          : "The approval request was invalid. Refresh and try again."),
    };
  }

  return {
    success: false,
    status,
    code,
    message: readErrorMessage(
      payload,
      status,
      "Unable to approve and assign this request. Please try again.",
    ),
  };
}

export type RejectRequestResult =
  | { success: true; message: string }
  | { success: false; message: string; code?: string; status?: number };

export async function rejectCollectionRequestAction(
  requestId: string,
  reason: string,
): Promise<RejectRequestResult> {
  await requiredRole("admin");

  const id = typeof requestId === "string" ? requestId.trim() : "";
  const trimmedReason = typeof reason === "string" ? reason.trim() : "";

  if (!id) {
    return {
      success: false,
      message: "Request details are invalid. Please refresh and try again.",
    };
  }
  if (!trimmedReason) {
    return { success: false, message: "Rejection reason is required." };
  }
  if (trimmedReason.length > 500) {
    return {
      success: false,
      message: "Rejection reason must be at most 500 characters.",
    };
  }

  const token = await getToken();

  let endpoint: string;
  try {
    endpoint = buildCollectionRequestApiUrl(
      `/api/v1/admin/collection-requests/${encodeURIComponent(id)}/reject`,
    );
  } catch {
    return {
      success: false,
      message: "Collection request service is unavailable. Please try again.",
    };
  }

  let response: Response;
  try {
    response = await fetch(endpoint, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ reason: trimmedReason }),
      cache: "no-store",
    });
  } catch {
    return {
      success: false,
      message: "Unable to reach the collection request service. Please try again.",
    };
  }

  let payload: unknown = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  if (response.ok && isCollectionRequestApiResponse(payload) && payload.success) {
    revalidatePath("/admin/requests");
    revalidatePath(`/admin/requests/${id}`);
    return {
      success: true,
      message: payload.message || "Collection request rejected successfully.",
    };
  }

  const apiError = readCollectionRequestApiError(payload);
  const code = apiError.code;
  const status = response.status;

  if (status === 409) {
    return {
      success: false,
      status,
      code,
      message:
        apiError.message ||
        "This request changed before it could be rejected. Refresh and review the latest state before trying again.",
    };
  }

  if (status === 400 || status === 404) {
    return {
      success: false,
      status,
      code,
      message:
        apiError.message ||
        (status === 404
          ? "The collection request could not be found. Refresh and try again."
          : "The rejection request was invalid. Refresh and try again."),
    };
  }

  return {
    success: false,
    status,
    code,
    message: readErrorMessage(
      payload,
      status,
      "Unable to reject this request. Please try again.",
      "You do not have permission to reject collection requests.",
    ),
  };
}

export type ReassignOperatorResult =
  | { success: true; message: string }
  | { success: false; message: string; code?: string; status?: number };

export async function reassignCollectionRequestAction(
  requestId: string,
  operatorId: string,
  reason: string,
): Promise<ReassignOperatorResult> {
  await requiredRole("admin");

  const id = typeof requestId === "string" ? requestId.trim() : "";
  const selectedOperatorId =
    typeof operatorId === "string" ? operatorId.trim() : "";
  const trimmedReason = typeof reason === "string" ? reason.trim() : "";

  if (!id) {
    return {
      success: false,
      message: "Request details are invalid. Please refresh and try again.",
    };
  }
  if (!selectedOperatorId) {
    return {
      success: false,
      message: "Select a different active Operator before confirming reassignment.",
    };
  }
  if (!trimmedReason) {
    return { success: false, message: "Reassignment reason is required." };
  }
  if (trimmedReason.length > 500) {
    return {
      success: false,
      message: "Reassignment reason must be at most 500 characters.",
    };
  }

  const token = await getToken();

  let endpoint: string;
  try {
    endpoint = buildCollectionRequestApiUrl(
      `/api/v1/admin/collection-requests/${encodeURIComponent(id)}/reassign`,
    );
  } catch {
    return {
      success: false,
      message: "Collection request service is unavailable. Please try again.",
    };
  }

  let response: Response;
  try {
    response = await fetch(endpoint, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ operatorId: selectedOperatorId, reason: trimmedReason }),
      cache: "no-store",
    });
  } catch {
    return {
      success: false,
      message: "Unable to reach the collection request service. Please try again.",
    };
  }

  let payload: unknown = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  if (response.ok && isCollectionRequestApiResponse(payload) && payload.success) {
    revalidatePath("/admin/requests");
    revalidatePath(`/admin/requests/${id}`);
    return {
      success: true,
      message: payload.message || "Collection request reassigned successfully.",
    };
  }

  const apiError = readCollectionRequestApiError(payload);
  const code = apiError.code;
  const status = response.status;

  if (status === 409) {
    const message =
      code === "OPERATOR_INACTIVE"
        ? "The selected Operator is no longer active. Refresh and choose an active Operator."
        : apiError.message ||
          "This request changed before it could be reassigned. Refresh and review the latest state before trying again.";
    return { success: false, status, code, message };
  }

  if (status === 400 || status === 404) {
    const message =
      code === "OPERATOR_NOT_FOUND"
        ? "The selected Operator could not be found. Refresh and choose an active Operator."
        : apiError.message ||
          (status === 404
            ? "The collection request or Operator could not be found. Refresh and try again."
            : "The reassignment request was invalid. Refresh and try again.");
    return {
      success: false,
      status,
      code,
      message,
    };
  }

  if (status === 503) {
    return {
      success: false,
      status,
      code,
      message:
        apiError.message ||
        "Operator verification is temporarily unavailable. Please try again in a moment.",
    };
  }

  return {
    success: false,
    status,
    code,
    message: readErrorMessage(
      payload,
      status,
      "Unable to reassign this request. Please try again.",
      "You do not have permission to reassign collection requests.",
    ),
  };
}

export type ListActiveOperatorsResult =
  | { success: true; data: OperatorListResult }
  | { success: false; message: string; status?: number };

export async function listActiveOperatorsAction(params: {
  page?: number;
  limit?: number;
  search?: string;
}): Promise<ListActiveOperatorsResult> {
  await requiredRole("admin");

  const page =
    Number.isSafeInteger(params.page) && (params.page ?? 0) >= 1
      ? (params.page as number)
      : 1;
  const limit =
    Number.isSafeInteger(params.limit) && (params.limit ?? 0) >= 1
      ? Math.min(params.limit as number, 100)
      : 10;
  const search = typeof params.search === "string" ? params.search.trim() : "";

  try {
    const data = await getOperators({
      page,
      limit,
      ...(search ? { search } : {}),
      status: "active",
    });
    return { success: true, data };
  } catch (error) {
    if (isNextControlFlowError(error)) {
      throw error;
    }
    if (error instanceof OperatorApiError) {
      if (error.status === 401) {
        return {
          success: false,
          status: 401,
          message: "Your session has expired. Please sign in again.",
        };
      }
      if (error.status === 403) {
        return {
          success: false,
          status: 403,
          message: "You do not have permission to view Operators.",
        };
      }
      return {
        success: false,
        status: error.status,
        message: error.message || "Unable to load active Operators.",
      };
    }
    return {
      success: false,
      message: "Unable to load active Operators. Please try again.",
    };
  }
}
