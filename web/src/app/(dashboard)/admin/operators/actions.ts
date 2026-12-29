"use server";

import { revalidatePath } from "next/cache";
import { getToken, requiredRole } from "@/lib/core/server-session";
import {
  buildOperatorApiUrl,
  isOperator,
} from "@/lib/services/operator-service";
import type {
  ConvertCustomerPayload,
  CreateOperatorPayload,
  OperatorApiResponse,
  OperatorMutationResult,
  UpdateOperatorPayload,
} from "@/types/operator";
import {
  convertCustomerPayloadSchema,
  createOperatorSchema,
  updateOperatorSchema,
} from "./operator-schema";

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const isApiResponse = (value: unknown): value is OperatorApiResponse<unknown> =>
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
    return "You do not have permission to manage Operators.";
  }
  if (isRecord(payload) && typeof payload.message === "string") {
    const message = payload.message.trim();
    if (message) {
      return message;
    }
  }
  return fallback;
};

const sendOperatorMutation = async ({
  method,
  path,
  body,
  fallbackMessage,
}: {
  method: "POST" | "PATCH";
  path: string;
  body: unknown;
  fallbackMessage: string;
}): Promise<OperatorMutationResult> => {
  const token = await getToken();

  let endpoint: string;
  try {
    endpoint = buildOperatorApiUrl(path);
  } catch {
    return {
      success: false,
      message: "Operator service is unavailable. Please try again.",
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
      message: "Unable to reach the Operator service. Please try again.",
    };
  }

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    return {
      success: false,
      message: "The Operator service returned an unexpected response.",
    };
  }

  if (!response.ok || !isApiResponse(payload) || !payload.success) {
    return {
      success: false,
      message: readErrorMessage(payload, response.status, fallbackMessage),
    };
  }

  if (!isOperator(payload.data)) {
    return {
      success: false,
      message: "The Operator service returned an unexpected response.",
    };
  }

  return {
    success: true,
    message: payload.message,
    data: payload.data,
  };
};

export async function createOperatorAction(
  input: CreateOperatorPayload,
): Promise<OperatorMutationResult> {
  await requiredRole("admin");

  const parsed = createOperatorSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      message:
        parsed.error.issues[0]?.message ?? "Enter valid Operator details.",
    };
  }

  const result = await sendOperatorMutation({
    method: "POST",
    path: "/api/v1/admin/operators",
    body: {
      name: parsed.data.name.trim(),
      email: parsed.data.email.trim().toLowerCase(),
      phoneNumber: parsed.data.phoneNumber.trim(),
      password: parsed.data.password,
    },
    fallbackMessage: "Unable to create the Operator. Please try again.",
  });

  if (result.success) {
    revalidatePath("/admin/operators");
  }

  return result;
}

export async function convertCustomerAction(
  input: ConvertCustomerPayload,
): Promise<OperatorMutationResult> {
  await requiredRole("admin");

  const parsed = convertCustomerPayloadSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      message:
        parsed.error.issues[0]?.message ?? "Enter valid conversion details.",
    };
  }

  const result = await sendOperatorMutation({
    method: "POST",
    path: "/api/v1/admin/operators/convert",
    body: {
      userId: parsed.data.userId.trim(),
      name: parsed.data.name.trim(),
      phoneNumber: parsed.data.phoneNumber.trim(),
      password: parsed.data.password,
    },
    fallbackMessage: "Unable to convert the Customer. Please try again.",
  });

  if (result.success) {
    revalidatePath("/admin/operators");
  }

  return result;
}

export async function updateOperatorAction(
  operatorId: string,
  input: UpdateOperatorPayload,
): Promise<OperatorMutationResult> {
  await requiredRole("admin");

  if (typeof operatorId !== "string" || !operatorId.trim()) {
    return {
      success: false,
      message: "Operator details are invalid. Please try again.",
    };
  }

  const parsed = updateOperatorSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      message:
        parsed.error.issues[0]?.message ?? "Enter valid Operator details.",
    };
  }

  const id = operatorId.trim();
  const result = await sendOperatorMutation({
    method: "PATCH",
    path: `/api/v1/admin/operators/${encodeURIComponent(id)}`,
    body: {
      name: parsed.data.name.trim(),
      phoneNumber: parsed.data.phoneNumber.trim(),
    },
    fallbackMessage: "Unable to update the Operator. Please try again.",
  });

  if (result.success) {
    revalidatePath("/admin/operators");
    revalidatePath(`/admin/operators/${id}`);
  }

  return result;
}
