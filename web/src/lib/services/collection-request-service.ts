import "server-only";

import {
  PAYMENT_STATUSES,
  REQUEST_STATUSES,
  REQUEST_TIME_SLOTS,
  type CollectionRequest,
  type CollectionRequestApiResponse,
  type CollectionRequestItem,
  type CollectionRequestPreview,
  type CustomerSnapshot,
  type PaymentStatus,
  type RequestStatus,
  type RequestTimeSlot,
  type UploadedWasteImage,
} from "@/types/collection-request";

const DECIMAL_STRING_PATTERN = /^(?:0|[1-9]\d*)(?:\.\d+)?$/;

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
  isOptionalString(value.imageUrl);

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
  isOptionalString(value.updatedAt);

export const buildCollectionRequestApiUrl = (path: string): string => {
  const apiBaseUrl = process.env.NEXT_PUBLIC_AUTH_URL?.trim();
  if (!apiBaseUrl) {
    throw new Error("Collection request API is not configured.");
  }

  try {
    return new URL(path, apiBaseUrl).toString();
  } catch {
    throw new Error("Collection request API is not configured.");
  }
};
