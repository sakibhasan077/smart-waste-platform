"use server";

import { getToken, requiredRole } from "@/lib/core/server-session";
import {
  buildCollectionRequestApiUrl,
  isCollectionRequest,
  isCollectionRequestApiResponse,
  isRecord,
  isRequestPreviewResult,
  isUploadedWasteImage,
  readCollectionRequestApiError,
} from "@/lib/services/collection-request-service";
import type {
  CollectionRequestInput,
  CreateCollectionRequestActionInput,
  CreateCollectionRequestResult,
  PreviewCollectionRequestResult,
  UploadCollectionRequestImageResult,
} from "@/types/collection-request";
import {
  ALLOWED_IMAGE_TYPES,
  MAX_IMAGE_SIZE_BYTES,
} from "./request-pickup-format";
import {
  MAX_IDEMPOTENCY_KEY_LENGTH,
  MAX_REVIEW_TOKEN_LENGTH,
  collectionRequestInputSchema,
  normalizeCollectionRequestInput,
} from "./request-pickup-schema";

const mapApiError = (
  payload: unknown,
  status: number,
  fallback: string,
): { message: string; code?: string } => {
  const apiError = readCollectionRequestApiError(payload);
  let message = fallback;

  if (status === 401) {
    message = "Your session has expired. Please sign in again.";
  } else if (status === 413) {
    message = apiError.message ?? "Image exceeds the 5 MB size limit.";
  } else if (
    status === 403 &&
    apiError.code !== "CUSTOMER_PROFILE_INCOMPLETE" &&
    apiError.code !== "ACCOUNT_DEACTIVATED"
  ) {
    message = "You do not have permission to request a pickup.";
  } else if (status < 500 && apiError.message) {
    message = apiError.message;
  }

  return {
    message,
    ...(apiError.code ? { code: apiError.code } : {}),
  };
};

const readPayload = async (
  response: Response,
): Promise<{ ok: true; payload: unknown } | { ok: false }> => {
  try {
    return { ok: true, payload: await response.json() };
  } catch {
    return { ok: false };
  }
};

export async function previewCollectionRequestAction(
  input: CollectionRequestInput,
): Promise<PreviewCollectionRequestResult> {
  await requiredRole("customer");
  const token = await getToken();

  const parsed = collectionRequestInputSchema.safeParse(input);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    const field = issue?.path.length ? String(issue.path[0]) : undefined;
    return {
      success: false,
      message: issue?.message ?? "Enter valid pickup request details.",
      code: "VALIDATION_ERROR",
      ...(field ? { field } : {}),
    };
  }

  const payload = normalizeCollectionRequestInput(parsed.data);

  let endpoint: string;
  try {
    endpoint = buildCollectionRequestApiUrl(
      "/api/v1/collection-requests/preview",
    );
  } catch {
    return {
      success: false,
      message: "Request pickup service is unavailable. Please try again.",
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
      body: JSON.stringify(payload),
      cache: "no-store",
    });
  } catch {
    return {
      success: false,
      message: "Unable to reach the request pickup service. Please try again.",
    };
  }

  const parsedResponse = await readPayload(response);
  if (!parsedResponse.ok) {
    return {
      success: false,
      message: "The request pickup service returned an unexpected response.",
    };
  }
  const responsePayload = parsedResponse.payload;

  if (
    !response.ok ||
    !isCollectionRequestApiResponse(responsePayload) ||
    !responsePayload.success
  ) {
    return {
      success: false,
      ...mapApiError(
        responsePayload,
        response.status,
        "Unable to prepare your request review. Please try again.",
      ),
    };
  }

  if (!isRequestPreviewResult(responsePayload.data)) {
    return {
      success: false,
      message: "The request pickup service returned an unexpected response.",
    };
  }

  return {
    success: true,
    message: responsePayload.message,
    data: responsePayload.data,
  };
}

export async function uploadCollectionRequestImageAction(
  formData: FormData,
): Promise<UploadCollectionRequestImageResult> {
  await requiredRole("customer");
  const token = await getToken();

  if (!(formData instanceof FormData)) {
    return {
      success: false,
      message: "Choose an image to upload.",
      code: "VALIDATION_ERROR",
    };
  }

  const image = formData.get("image");
  if (!(image instanceof File) || image.size === 0) {
    return {
      success: false,
      message: "Choose an image to upload.",
      code: "VALIDATION_ERROR",
    };
  }
  if (!(ALLOWED_IMAGE_TYPES as readonly string[]).includes(image.type)) {
    return {
      success: false,
      message: "Use a JPEG, PNG, or WebP image.",
      code: "VALIDATION_ERROR",
    };
  }
  if (image.size > MAX_IMAGE_SIZE_BYTES) {
    return {
      success: false,
      message: "Image must be 5 MB or smaller.",
      code: "VALIDATION_ERROR",
    };
  }

  let endpoint: string;
  try {
    endpoint = buildCollectionRequestApiUrl(
      "/api/v1/collection-requests/images",
    );
  } catch {
    return {
      success: false,
      message: "Request pickup service is unavailable. Please try again.",
    };
  }

  const requestData = new FormData();
  requestData.append("image", image, image.name || "waste-image");

  let response: Response;
  try {
    response = await fetch(endpoint, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
      body: requestData,
      cache: "no-store",
    });
  } catch {
    return {
      success: false,
      message: "Unable to reach the request pickup service. Please try again.",
    };
  }

  const parsedResponse = await readPayload(response);
  if (!parsedResponse.ok) {
    return {
      success: false,
      message: "The request pickup service returned an unexpected response.",
    };
  }
  const responsePayload = parsedResponse.payload;

  if (
    !response.ok ||
    !isCollectionRequestApiResponse(responsePayload) ||
    !responsePayload.success
  ) {
    return {
      success: false,
      ...mapApiError(
        responsePayload,
        response.status,
        "Unable to upload the image. Please try again.",
      ),
    };
  }

  if (!isUploadedWasteImage(responsePayload.data)) {
    return {
      success: false,
      message: "The request pickup service returned an unexpected response.",
    };
  }

  return {
    success: true,
    message: responsePayload.message,
    data: responsePayload.data,
  };
}

export async function createCollectionRequestAction(
  input: CreateCollectionRequestActionInput,
): Promise<CreateCollectionRequestResult> {
  await requiredRole("customer");
  const token = await getToken();

  if (!isRecord(input)) {
    return {
      success: false,
      message: "Request details are invalid. Please review your request again.",
      code: "VALIDATION_ERROR",
    };
  }

  const parsedRequest = collectionRequestInputSchema.safeParse(input.request);
  if (!parsedRequest.success) {
    const issue = parsedRequest.error.issues[0];
    const field = issue?.path.length ? String(issue.path[0]) : undefined;
    return {
      success: false,
      message: issue?.message ?? "Request details are invalid.",
      code: "VALIDATION_ERROR",
      ...(field ? { field } : {}),
    };
  }

  const reviewToken =
    typeof input.reviewToken === "string" ? input.reviewToken : "";
  if (!reviewToken) {
    return {
      success: false,
      message: "Your review is invalid. Please review your request again.",
      code: "REVIEW_TOKEN_INVALID",
    };
  }
  if (reviewToken.length > MAX_REVIEW_TOKEN_LENGTH) {
    return {
      success: false,
      message: "Your review is invalid. Please review your request again.",
      code: "REVIEW_TOKEN_INVALID",
    };
  }

  const idempotencyKey =
    typeof input.idempotencyKey === "string" ? input.idempotencyKey.trim() : "";
  if (!idempotencyKey) {
    return {
      success: false,
      message: "A submission key is required. Please review your request again.",
      code: "IDEMPOTENCY_KEY_REQUIRED",
    };
  }
  if (idempotencyKey.length > MAX_IDEMPOTENCY_KEY_LENGTH) {
    return {
      success: false,
      message:
        "The submission key is too long. Please review your request again.",
      code: "IDEMPOTENCY_KEY_REQUIRED",
    };
  }

  const payload = normalizeCollectionRequestInput(parsedRequest.data);

  let endpoint: string;
  try {
    endpoint = buildCollectionRequestApiUrl("/api/v1/collection-requests");
  } catch {
    return {
      success: false,
      message: "Request pickup service is unavailable. Please try again.",
    };
  }

  let response: Response;
  try {
    response = await fetch(endpoint, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
        "Idempotency-Key": idempotencyKey,
      },
      body: JSON.stringify({
        ...payload,
        reviewToken,
      }),
      cache: "no-store",
    });
  } catch {
    return {
      success: false,
      message: "Unable to reach the request pickup service. Please try again.",
    };
  }

  const parsedResponse = await readPayload(response);
  if (!parsedResponse.ok) {
    return {
      success: false,
      message: "The request pickup service returned an unexpected response.",
    };
  }
  const responsePayload = parsedResponse.payload;

  if (
    !response.ok ||
    !isCollectionRequestApiResponse(responsePayload) ||
    !responsePayload.success
  ) {
    return {
      success: false,
      ...mapApiError(
        responsePayload,
        response.status,
        "Unable to submit your collection request. Please try again.",
      ),
    };
  }

  if (!isCollectionRequest(responsePayload.data)) {
    return {
      success: false,
      message: "The request pickup service returned an unexpected response.",
    };
  }

  return {
    success: true,
    message: responsePayload.message,
    data: responsePayload.data,
    replayed: response.status === 200,
  };
}
