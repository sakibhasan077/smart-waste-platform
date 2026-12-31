import "server-only";

import { getFetch } from "@/lib/core/server-session";
import {
  PAYMENT_STATUSES,
  REQUEST_STATUSES,
  REQUEST_TIME_SLOTS,
  type CollectionRequest,
  type CollectionRequestAdminListParams,
  type CollectionRequestAdminListResult,
  type CollectionRequestAdminSummary,
  type CollectionRequestApiResponse,
  type CollectionRequestItem,
  type CollectionRequestPagination,
  type CollectionRequestPreview,
  type CustomerSnapshot,
  type PaymentStatus,
  type RequestStatus,
  type RequestTimeSlot,
  type UploadedWasteImage,
} from "@/types/collection-request";

const DECIMAL_STRING_PATTERN = /^(?:0|[1-9]\d*)(?:\.\d+)?$/;

const isSecureImageUrl = (value: string): boolean => {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password;
  } catch {
    return false;
  }
};

export const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const isNonEmptyString = (value: unknown): value is string =>
  typeof value === "string" && value.trim().length > 0;

const isOptionalString = (value: unknown): value is string | undefined =>
  value === undefined || typeof value === "string";

const isFiniteNumber = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value);

const isTimeSlot = (value: unknown): value is RequestTimeSlot =>
  typeof value === "string" &&
  (REQUEST_TIME_SLOTS as readonly string[]).includes(value);

const isRequestStatus = (value: unknown): value is RequestStatus =>
  typeof value === "string" &&
  (REQUEST_STATUSES as readonly string[]).includes(value);

const isPaymentStatus = (value: unknown): value is PaymentStatus =>
  typeof value === "string" &&
  (PAYMENT_STATUSES as readonly string[]).includes(value);

export const isCollectionRequestApiResponse = (
  value: unknown,
): value is CollectionRequestApiResponse<unknown> =>
  isRecord(value) &&
  typeof value.message === "string" &&
  (value.success === true
    ? Object.hasOwn(value, "data")
    : value.success === false);

export const readCollectionRequestApiError = (
  payload: unknown,
): { message?: string; code?: string } => {
  if (!isRecord(payload)) {
    return {};
  }

  const message =
    typeof payload.message === "string" && payload.message.trim()
      ? payload.message.trim()
      : undefined;
  const code =
    typeof payload.code === "string" && payload.code.trim()
      ? payload.code.trim()
      : undefined;

  return {
    ...(message ? { message } : {}),
    ...(code ? { code } : {}),
  };
};

export const isUploadedWasteImage = (
  value: unknown,
): value is UploadedWasteImage =>
  isRecord(value) &&
  isNonEmptyString(value.imageId) &&
  isNonEmptyString(value.url) &&
  isNonEmptyString(value.mimeType) &&
  isFiniteNumber(value.sizeBytes) &&
  value.sizeBytes >= 0;

export const isCollectionRequestItem = (
  value: unknown,
): value is CollectionRequestItem =>
  isRecord(value) &&
  isNonEmptyString(value.categoryId) &&
  isNonEmptyString(value.categoryName) &&
  isFiniteNumber(value.pricePerKg) &&
  value.pricePerKg >= 0 &&
  isFiniteNumber(value.estimatedWeight) &&
  value.estimatedWeight > 0 &&
  typeof value.lineSubtotal === "string" &&
  DECIMAL_STRING_PATTERN.test(value.lineSubtotal.trim()) &&
  isOptionalString(value.description) &&
  isOptionalString(value.imageId) &&
  (value.imageUrl === undefined ||
    (typeof value.imageUrl === "string" &&
      isSecureImageUrl(value.imageUrl.trim())));

const isCustomerSnapshot = (value: unknown): value is CustomerSnapshot =>
  isRecord(value) &&
  isNonEmptyString(value.name) &&
  isNonEmptyString(value.email) &&
  isOptionalString(value.phoneNumber);

const isServiceAreaSnapshot = (
  value: unknown,
): value is { name: string; cityOrDistrict: string } =>
  isRecord(value) &&
  isNonEmptyString(value.name) &&
  isNonEmptyString(value.cityOrDistrict);

export const isRequestPreviewResult = (
  value: unknown,
): value is CollectionRequestPreview =>
  isRecord(value) &&
  isRecord(value.serviceArea) &&
  isNonEmptyString(value.serviceArea._id) &&
  isNonEmptyString(value.serviceArea.name) &&
  isNonEmptyString(value.serviceArea.cityOrDistrict) &&
  Array.isArray(value.items) &&
  value.items.length > 0 &&
  value.items.every(isCollectionRequestItem) &&
  isNonEmptyString(value.pickupAddress) &&
  isNonEmptyString(value.preferredPickupDate) &&
  isTimeSlot(value.preferredTimeSlot) &&
  isOptionalString(value.additionalInstructions) &&
  isFiniteNumber(value.estimatedFee) &&
  value.estimatedFee >= 0 &&
  value.currency === "BDT" &&
  isNonEmptyString(value.reviewToken) &&
  isNonEmptyString(value.reviewExpiresAt) &&
  !Number.isNaN(new Date(value.reviewExpiresAt).getTime());

const isNullableString = (value: unknown): value is string | null =>
  value === null || typeof value === "string";

const isAssignmentAction = (
  value: unknown,
): value is "ASSIGNED" | "REASSIGNED" | "UNASSIGNED" =>
  value === "ASSIGNED" || value === "REASSIGNED" || value === "UNASSIGNED";

const isAssignmentHistoryEvent = (
  value: unknown,
): value is NonNullable<CollectionRequest["assignmentHistory"]>[number] =>
  isRecord(value) &&
  isAssignmentAction(value.action) &&
  isNullableString(value.previousOperatorId) &&
  isNullableString(value.operatorId) &&
  isNonEmptyString(value.changedBy) &&
  (value.reason === null || typeof value.reason === "string") &&
  isNonEmptyString(value.createdAt) &&
  !Number.isNaN(new Date(value.createdAt).getTime());

const isRequestRejection = (
  value: unknown,
): value is NonNullable<CollectionRequest["rejection"]> =>
  isRecord(value) &&
  isNonEmptyString(value.reason) &&
  isNonEmptyString(value.rejectedBy) &&
  isNonEmptyString(value.rejectedAt) &&
  !Number.isNaN(new Date(value.rejectedAt).getTime());

const hasValidAdminDetailFields = (value: Record<string, unknown>): boolean =>
  (value.operatorId === undefined || isNullableString(value.operatorId)) &&
  (value.assignmentHistory === undefined ||
    (Array.isArray(value.assignmentHistory) &&
      value.assignmentHistory.every(isAssignmentHistoryEvent))) &&
  (value.rejection === undefined ||
    value.rejection === null ||
    isRequestRejection(value.rejection)) &&
  (value.collectionStartedAt === undefined ||
    value.collectionStartedAt === null ||
    (typeof value.collectionStartedAt === "string" &&
      !Number.isNaN(new Date(value.collectionStartedAt).getTime())));

export const isCollectionRequest = (
  value: unknown,
): value is CollectionRequest =>
  isRecord(value) &&
  isNonEmptyString(value._id) &&
  isNonEmptyString(value.requestNumber) &&
  isNonEmptyString(value.customerId) &&
  isCustomerSnapshot(value.customerSnapshot) &&
  isNonEmptyString(value.serviceAreaId) &&
  isServiceAreaSnapshot(value.serviceAreaSnapshot) &&
  Array.isArray(value.items) &&
  value.items.length > 0 &&
  value.items.every(isCollectionRequestItem) &&
  isNonEmptyString(value.pickupAddress) &&
  isNonEmptyString(value.preferredPickupDate) &&
  isTimeSlot(value.preferredTimeSlot) &&
  isOptionalString(value.additionalInstructions) &&
  isRequestStatus(value.requestStatus) &&
  isPaymentStatus(value.paymentStatus) &&
  isFiniteNumber(value.estimatedFee) &&
  value.estimatedFee >= 0 &&
  value.currency === "BDT" &&
  isOptionalString(value.createdAt) &&
  isOptionalString(value.updatedAt) &&
  hasValidAdminDetailFields(value);

export const isAdminCollectionRequestDetail = (
  value: unknown,
): value is CollectionRequest =>
  isCollectionRequest(value) &&
  isRecord(value) &&
  isNullableString(value.operatorId) &&
  Array.isArray(value.assignmentHistory) &&
  value.assignmentHistory.every(isAssignmentHistoryEvent) &&
  (value.rejection === null || isRequestRejection(value.rejection)) &&
  (value.collectionStartedAt === null ||
    (typeof value.collectionStartedAt === "string" &&
      !Number.isNaN(new Date(value.collectionStartedAt).getTime())));

export const isCollectionRequestAdminSummary = (
  value: unknown,
): value is CollectionRequestAdminSummary =>
  isRecord(value) &&
  isNonEmptyString(value._id) &&
  isNonEmptyString(value.requestNumber) &&
  isCustomerSnapshot(value.customerSnapshot) &&
  isServiceAreaSnapshot(value.serviceAreaSnapshot) &&
  isNonEmptyString(value.preferredPickupDate) &&
  isTimeSlot(value.preferredTimeSlot) &&
  isRequestStatus(value.requestStatus) &&
  isPaymentStatus(value.paymentStatus) &&
  isFiniteNumber(value.estimatedFee) &&
  value.estimatedFee >= 0 &&
  value.currency === "BDT" &&
  typeof value.itemCount === "number" &&
  Number.isSafeInteger(value.itemCount) &&
  value.itemCount >= 0 &&
  isOptionalString(value.createdAt) &&
  isOptionalString(value.updatedAt);

const isCollectionRequestPagination = (
  value: unknown,
): value is CollectionRequestPagination =>
  isRecord(value) &&
  typeof value.page === "number" &&
  Number.isSafeInteger(value.page) &&
  value.page >= 1 &&
  typeof value.limit === "number" &&
  Number.isSafeInteger(value.limit) &&
  value.limit >= 1 &&
  typeof value.total === "number" &&
  Number.isSafeInteger(value.total) &&
  value.total >= 0 &&
  typeof value.totalPages === "number" &&
  Number.isSafeInteger(value.totalPages) &&
  value.totalPages >= 0;

export const isCollectionRequestAdminListResult = (
  value: unknown,
): value is CollectionRequestAdminListResult =>
  isRecord(value) &&
  Array.isArray(value.requests) &&
  value.requests.every(isCollectionRequestAdminSummary) &&
  isCollectionRequestPagination(value.pagination);

export const buildCollectionRequestApiUrl = (
  path: string,
  query?: URLSearchParams,
): string => {
  const apiBaseUrl = process.env.NEXT_PUBLIC_AUTH_URL?.trim();
  if (!apiBaseUrl) {
    throw new Error("Collection request API is not configured.");
  }

  try {
    const url = new URL(path, apiBaseUrl);
    query?.forEach((value, key) => {
      url.searchParams.append(key, value);
    });
    return url.toString();
  } catch {
    throw new Error("Collection request API is not configured.");
  }
};

export class CollectionRequestApiError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "CollectionRequestApiError";
    this.status = status;
  }
}

export class CollectionRequestNotFoundError extends Error {
  constructor(message = "Collection request not found") {
    super(message);
    this.name = "CollectionRequestNotFoundError";
  }
}

export const getAdminCollectionRequests = async (
  params: CollectionRequestAdminListParams = {},
): Promise<CollectionRequestAdminListResult> => {
  const query = new URLSearchParams();
  if (params.page !== undefined) {
    query.set("page", String(params.page));
  }
  if (params.limit !== undefined) {
    query.set("limit", String(params.limit));
  }
  const search = params.search?.trim();
  if (search) {
    query.set("search", search);
  }
  if (params.requestStatus) {
    query.set("requestStatus", params.requestStatus);
  }
  if (params.paymentStatus) {
    query.set("paymentStatus", params.paymentStatus);
  }

  const response = await getFetch(
    buildCollectionRequestApiUrl("/api/v1/admin/collection-requests", query),
  );

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw new CollectionRequestApiError(
      response.status,
      "Unable to load collection requests. Please try again.",
    );
  }

  if (
    !response.ok ||
    !isCollectionRequestApiResponse(payload) ||
    !payload.success
  ) {
    const apiError = readCollectionRequestApiError(payload);
    throw new CollectionRequestApiError(
      response.status,
      apiError.message ?? "Unable to load collection requests. Please try again.",
    );
  }

  if (!isCollectionRequestAdminListResult(payload.data)) {
    throw new CollectionRequestApiError(
      response.status,
      "The collection request service returned an unexpected response.",
    );
  }

  return payload.data;
};

export const getAdminCollectionRequest = async (
  requestId: string,
): Promise<CollectionRequest> => {
  const id = requestId.trim();
  if (!id) {
    throw new CollectionRequestNotFoundError();
  }

  const response = await getFetch(
    buildCollectionRequestApiUrl(
      `/api/v1/admin/collection-requests/${encodeURIComponent(id)}`,
    ),
  );

  if (response.status === 400 || response.status === 404) {
    let message = "Collection request not found";
    try {
      message =
        readCollectionRequestApiError(await response.json()).message ?? message;
    } catch {
      // Non-JSON 400/404 responses still indicate an invalid or missing request.
    }
    throw new CollectionRequestNotFoundError(message);
  }

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw new CollectionRequestApiError(
      response.status,
      "Unable to load the collection request. Please try again.",
    );
  }

  if (!response.ok || !isCollectionRequestApiResponse(payload) || !payload.success) {
    const apiError = readCollectionRequestApiError(payload);
    throw new CollectionRequestApiError(
      response.status,
      apiError.message ??
        "Unable to load the collection request. Please try again.",
    );
  }

  if (!isAdminCollectionRequestDetail(payload.data)) {
    throw new CollectionRequestApiError(
      response.status,
      "The collection request service returned an unexpected response.",
    );
  }

  return payload.data;
};
