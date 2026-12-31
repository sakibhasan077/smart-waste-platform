import AppError from "../../errors/AppError.js";
import {
  ADDITIONAL_INSTRUCTIONS_MAX_LENGTH,
  ERROR_CODES,
  ITEM_DESCRIPTION_MAX_LENGTH,
  MAX_CATEGORIES_PER_REQUEST,
  MAX_PICKUP_DAYS_AHEAD,
  MAX_WEIGHT_DECIMALS,
  MAX_WEIGHT_KG,
  MANAGEMENT_REASON_MAX_LENGTH,
  MIN_PICKUP_DAYS_AHEAD,
  MIN_WEIGHT_KG,
  PAYMENT_STATUSES,
  PICKUP_ADDRESS_MAX_LENGTH,
  REQUEST_STATUSES,
  TIME_SLOT_VALUES,
  type PaymentStatus,
  type RequestStatus,
  type TimeSlot,
} from "./collection-request.constants.js";
import {
  getDhakaDateString,
  isPickupDateWithinWindow,
  parseDateOnly,
} from "./collection-request.date.js";
import { hasAtMostDecimalPlaces } from "./collection-request.decimal.js";
import type {
  AdminRequestListQuery,
  NormalizedRequestInput,
  NormalizedRequestItemInput,
} from "./collection-request.interface.js";

const OBJECT_ID_PATTERN = /^[0-9a-fA-F]{24}$/;

const PREVIEW_FIELDS = new Set([
  "serviceAreaId",
  "items",
  "pickupAddress",
  "preferredPickupDate",
  "preferredTimeSlot",
  "additionalInstructions",
]);

const CREATE_FIELDS = new Set([...PREVIEW_FIELDS, "reviewToken"]);

const ITEM_FIELDS = new Set([
  "categoryId",
  "estimatedWeight",
  "description",
  "imageId",
]);

export const DEFAULT_PAGE = 1;
export const DEFAULT_LIMIT = 10;
export const MAX_LIST_LIMIT = 100;

const ADMIN_QUERY_FIELDS = new Set([
  "page",
  "limit",
  "search",
  "requestStatus",
  "paymentStatus",
]);

const REQUEST_STATUS_SET = new Set<string>(REQUEST_STATUSES);
const PAYMENT_STATUS_SET = new Set<string>(PAYMENT_STATUSES);
const TIME_SLOT_SET = new Set<string>(TIME_SLOT_VALUES);

export const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

export const isValidObjectIdString = (value: unknown): value is string =>
  typeof value === "string" && OBJECT_ID_PATTERN.test(value);

export const escapeRegex = (value: string): string =>
  value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const validationError = (message: string): AppError =>
  new AppError(400, message, { code: ERROR_CODES.VALIDATION_ERROR });

const rejectUnsupportedFields = (
  input: Record<string, unknown>,
  allowedFields: Set<string>,
  label: string,
): void => {
  for (const field of Object.keys(input)) {
    if (!allowedFields.has(field)) {
      throw validationError(`Unsupported ${label} field: ${field}`);
    }
  }
};

const normalizeObjectId = (value: unknown, field: string): string => {
  if (!isValidObjectIdString(value)) {
    throw validationError(`${field} must be a valid ID`);
  }
  return value;
};

const normalizeRequiredText = (
  value: unknown,
  field: string,
  maxLength: number,
): string => {
  if (typeof value !== "string" || !value.trim()) {
    throw validationError(`${field} is required`);
  }
  const trimmed = value.trim();
  if (trimmed.length > maxLength) {
    throw validationError(`${field} must be at most ${maxLength} characters`);
  }
  return trimmed;
};

const normalizeOptionalText = (
  value: unknown,
  field: string,
  maxLength: number,
): string | undefined => {
  if (value === undefined) {
    return undefined;
  }
  if (typeof value !== "string") {
    throw validationError(`${field} must be a string`);
  }
  const trimmed = value.trim();
  if (!trimmed) {
    return undefined;
  }
  if (trimmed.length > maxLength) {
    throw validationError(`${field} must be at most ${maxLength} characters`);
  }
  return trimmed;
};

const normalizeWeight = (value: unknown, field: string): number => {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw validationError(`${field} must be a number`);
  }
  if (value < MIN_WEIGHT_KG || value > MAX_WEIGHT_KG) {
    throw validationError(
      `${field} must be between ${MIN_WEIGHT_KG} and ${MAX_WEIGHT_KG} kg`,
    );
  }
  if (!hasAtMostDecimalPlaces(value, MAX_WEIGHT_DECIMALS)) {
    throw validationError(
      `${field} must have at most ${MAX_WEIGHT_DECIMALS} decimal places`,
    );
  }
  return value;
};

const normalizeItems = (value: unknown): NormalizedRequestItemInput[] => {
  if (!Array.isArray(value)) {
    throw validationError("items must be an array");
  }
  if (value.length === 0) {
    throw validationError("At least one category item is required");
  }
  if (value.length > MAX_CATEGORIES_PER_REQUEST) {
    throw validationError(
      `A request may include at most ${MAX_CATEGORIES_PER_REQUEST} categories`,
    );
  }

  const seenCategoryIds = new Set<string>();
  const seenImageIds = new Set<string>();
  const items: NormalizedRequestItemInput[] = [];

  value.forEach((rawItem, index) => {
    if (!isRecord(rawItem)) {
      throw validationError(`items[${index}] must be an object`);
    }
    rejectUnsupportedFields(rawItem, ITEM_FIELDS, "item");

    const categoryId = normalizeObjectId(
      rawItem.categoryId,
      `items[${index}].categoryId`,
    );
    if (seenCategoryIds.has(categoryId)) {
      throw validationError("Each category may appear only once per request");
    }
    seenCategoryIds.add(categoryId);

    const estimatedWeight = normalizeWeight(
      rawItem.estimatedWeight,
      `items[${index}].estimatedWeight`,
    );
    const description = normalizeOptionalText(
      rawItem.description,
      `items[${index}].description`,
      ITEM_DESCRIPTION_MAX_LENGTH,
    );

    let imageId: string | undefined;
    if (Object.hasOwn(rawItem, "imageId")) {
      imageId = normalizeObjectId(rawItem.imageId, `items[${index}].imageId`);
      if (seenImageIds.has(imageId)) {
        throw validationError("Each image may be attached to only one category");
      }
      seenImageIds.add(imageId);
    }

    items.push({
      categoryId,
      estimatedWeight,
      ...(description !== undefined ? { description } : {}),
      ...(imageId !== undefined ? { imageId } : {}),
    });
  });

  return items.sort((left, right) =>
    left.categoryId.localeCompare(right.categoryId),
  );
};

const normalizePickupDate = (value: unknown, now: Date): string => {
  if (typeof value !== "string" || !value.trim()) {
    throw validationError("preferredPickupDate is required");
  }
  const dateString = value.trim();
  if (!parseDateOnly(dateString)) {
    throw validationError(
      "preferredPickupDate must be a valid date in YYYY-MM-DD format",
    );
  }
  if (
    !isPickupDateWithinWindow(
      dateString,
      now,
      MIN_PICKUP_DAYS_AHEAD,
      MAX_PICKUP_DAYS_AHEAD,
    )
  ) {
    throw validationError(
      "preferredPickupDate must be between tomorrow and 30 days ahead (Asia/Dhaka)",
    );
  }
  return dateString;
};

const normalizeTimeSlot = (value: unknown): TimeSlot => {
  if (typeof value !== "string" || !TIME_SLOT_SET.has(value)) {
    throw validationError(
      `preferredTimeSlot must be one of: ${TIME_SLOT_VALUES.join(", ")}`,
    );
  }
  return value as TimeSlot;
};

const normalizeCommonInput = (
  raw: unknown,
  now: Date,
  allowedFields: Set<string>,
): NormalizedRequestInput => {
  if (!isRecord(raw)) {
    throw validationError("Request details are required");
  }
  rejectUnsupportedFields(raw, allowedFields, "request");

  const serviceAreaId = normalizeObjectId(raw.serviceAreaId, "serviceAreaId");
  const items = normalizeItems(raw.items);
  const pickupAddress = normalizeRequiredText(
    raw.pickupAddress,
    "pickupAddress",
    PICKUP_ADDRESS_MAX_LENGTH,
  );
  const preferredPickupDate = normalizePickupDate(raw.preferredPickupDate, now);
  const preferredTimeSlot = normalizeTimeSlot(raw.preferredTimeSlot);
  const additionalInstructions = normalizeOptionalText(
    raw.additionalInstructions,
    "additionalInstructions",
    ADDITIONAL_INSTRUCTIONS_MAX_LENGTH,
  );

  return {
    serviceAreaId,
    items,
    pickupAddress,
    preferredPickupDate,
    preferredTimeSlot,
    ...(additionalInstructions !== undefined
      ? { additionalInstructions }
      : {}),
  };
};

export const normalizePreviewRequestInput = (
  raw: unknown,
  now: Date,
): NormalizedRequestInput => normalizeCommonInput(raw, now, PREVIEW_FIELDS);

export interface NormalizedCreateRequestPayload {
  input: NormalizedRequestInput;
  reviewToken: unknown;
}

export const normalizeCreateRequestInput = (
  raw: unknown,
  now: Date,
): NormalizedCreateRequestPayload => {
  const input = normalizeCommonInput(raw, now, CREATE_FIELDS);
  return {
    input,
    reviewToken: isRecord(raw) ? raw.reviewToken : undefined,
  };
};

export const normalizeIdempotencyKey = (value: unknown): string => {
  if (typeof value !== "string" || !value.trim()) {
    throw new AppError(400, "Idempotency-Key header is required", {
      code: ERROR_CODES.IDEMPOTENCY_KEY_REQUIRED,
    });
  }
  const trimmed = value.trim();
  if (trimmed.length > 200) {
    throw new AppError(400, "Idempotency-Key must be at most 200 characters", {
      code: ERROR_CODES.IDEMPOTENCY_KEY_REQUIRED,
    });
  }
  return trimmed;
};

export const normalizeManagementOperatorId = (value: unknown): string => {
  if (typeof value !== "string" || !value.trim()) {
    throw validationError("operatorId is required");
  }
  return value.trim();
};

export const normalizeManagementReason = (
  value: unknown,
  field = "reason",
): string => {
  if (typeof value !== "string" || !value.trim()) {
    throw validationError(`${field} is required`);
  }
  const reason = value.trim();
  if (reason.length > MANAGEMENT_REASON_MAX_LENGTH) {
    throw validationError(
      `${field} must be at most ${MANAGEMENT_REASON_MAX_LENGTH} characters`,
    );
  }
  return reason;
};

const parsePositiveInteger = (
  value: unknown,
  field: string,
  max?: number,
): number | undefined => {
  if (value === undefined) {
    return undefined;
  }
  if (typeof value !== "string" && typeof value !== "number") {
    throw validationError(`${field} must be a positive integer`);
  }
  const text = String(value).trim();
  if (!/^\d+$/.test(text)) {
    throw validationError(`${field} must be a positive integer`);
  }
  const parsed = Number(text);
  if (!Number.isSafeInteger(parsed) || parsed < 1) {
    throw validationError(`${field} must be a positive integer`);
  }
  if (max !== undefined && parsed > max) {
    throw validationError(`${field} must not exceed ${max}`);
  }
  return parsed;
};

export const normalizeAdminRequestListQuery = (
  query: unknown,
): AdminRequestListQuery => {
  if (!isRecord(query)) {
    throw validationError("Invalid query parameters");
  }
  rejectUnsupportedFields(query, ADMIN_QUERY_FIELDS, "query");

  const page = parsePositiveInteger(query.page, "page") ?? DEFAULT_PAGE;
  const limit =
    parsePositiveInteger(query.limit, "limit", MAX_LIST_LIMIT) ?? DEFAULT_LIMIT;

  let search: string | undefined;
  if (Object.hasOwn(query, "search")) {
    if (typeof query.search !== "string") {
      throw validationError("search must be a string");
    }
    const trimmed = query.search.trim();
    search = trimmed || undefined;
  }

  let requestStatus: RequestStatus | undefined;
  if (Object.hasOwn(query, "requestStatus")) {
    if (
      typeof query.requestStatus !== "string" ||
      !REQUEST_STATUS_SET.has(query.requestStatus)
    ) {
      throw validationError(
        `requestStatus must be one of: ${REQUEST_STATUSES.join(", ")}`,
      );
    }
    requestStatus = query.requestStatus as RequestStatus;
  }

  let paymentStatus: PaymentStatus | undefined;
  if (Object.hasOwn(query, "paymentStatus")) {
    if (
      typeof query.paymentStatus !== "string" ||
      !PAYMENT_STATUS_SET.has(query.paymentStatus)
    ) {
      throw validationError(
        `paymentStatus must be one of: ${PAYMENT_STATUSES.join(", ")}`,
      );
    }
    paymentStatus = query.paymentStatus as PaymentStatus;
  }

  return {
    page,
    limit,
    ...(search ? { search } : {}),
    ...(requestStatus ? { requestStatus } : {}),
    ...(paymentStatus ? { paymentStatus } : {}),
  };
};

export const getTodayInDhaka = (now: Date = new Date()): string =>
  getDhakaDateString(now);

const CUSTOMER_QUERY_FIELDS = new Set(["page", "limit", "search", "requestStatus"]);
const OPERATOR_QUERY_FIELDS = new Set(["page", "limit", "search", "requestStatus"]);

const normalizeScopedRequestListQuery = (
  query: unknown,
  allowedFields: Set<string>,
): { page: number; limit: number; search?: string; requestStatus?: RequestStatus } => {
  if (!isRecord(query)) {
    throw validationError("Invalid query parameters");
  }
  rejectUnsupportedFields(query, allowedFields, "query");

  const page = parsePositiveInteger(query.page, "page") ?? DEFAULT_PAGE;
  const limit =
    parsePositiveInteger(query.limit, "limit", MAX_LIST_LIMIT) ?? DEFAULT_LIMIT;

  let search: string | undefined;
  if (Object.hasOwn(query, "search")) {
    if (typeof query.search !== "string") {
      throw validationError("search must be a string");
    }
    const trimmed = query.search.trim();
    search = trimmed || undefined;
  }

  let requestStatus: RequestStatus | undefined;
  if (Object.hasOwn(query, "requestStatus")) {
    if (
      typeof query.requestStatus !== "string" ||
      !REQUEST_STATUS_SET.has(query.requestStatus)
    ) {
      throw validationError(
        `requestStatus must be one of: ${REQUEST_STATUSES.join(", ")}`,
      );
    }
    requestStatus = query.requestStatus as RequestStatus;
  }

  return {
    page,
    limit,
    ...(search ? { search } : {}),
    ...(requestStatus ? { requestStatus } : {}),
  };
};

export const normalizeCustomerRequestListQuery = (
  query: unknown,
): { page: number; limit: number; search?: string; requestStatus?: RequestStatus } =>
  normalizeScopedRequestListQuery(query, CUSTOMER_QUERY_FIELDS);

export const normalizeOperatorAssignmentListQuery = (
  query: unknown,
): { page: number; limit: number; search?: string; requestStatus?: RequestStatus } =>
  normalizeScopedRequestListQuery(query, OPERATOR_QUERY_FIELDS);
