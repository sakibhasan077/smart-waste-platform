import { createHmac, timingSafeEqual } from "node:crypto";
import AppError from "../../errors/AppError.js";
import {
  CURRENCY,
  ERROR_CODES,
  MAX_CATEGORIES_PER_REQUEST,
  REVIEW_TOKEN_TTL_MS,
  TIME_SLOT_VALUES,
  type TimeSlot,
} from "./collection-request.constants.js";
import { isValidDecimalString } from "./collection-request.decimal.js";

export interface ReviewTokenItem {
  categoryId: string;
  categoryName: string;
  pricePerKg: number;
  estimatedWeight: number;
  lineSubtotal: string;
  description?: string;
  imageId?: string;
  imageUrl?: string;
}

export interface ReviewTokenData {
  serviceArea: {
    _id: string;
    name: string;
    cityOrDistrict: string;
  };
  items: ReviewTokenItem[];
  pickupAddress: string;
  preferredPickupDate: string;
  preferredTimeSlot: TimeSlot;
  additionalInstructions?: string;
  estimatedFee: number;
  currency: typeof CURRENCY;
}

export interface ReviewTokenPayload extends ReviewTokenData {
  version: 1;
  customerId: string;
  issuedAt: number;
  expiresAt: number;
}

const BASE64URL_PATTERN = /^[A-Za-z0-9_-]+$/;
const TIME_SLOT_SET = new Set<string>(TIME_SLOT_VALUES);

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const invalidToken = (): AppError =>
  new AppError(400, "Review token is invalid", {
    code: ERROR_CODES.REVIEW_TOKEN_INVALID,
  });

const expiredToken = (): AppError =>
  new AppError(409, "Review has expired; request a fresh review", {
    code: ERROR_CODES.REVIEW_EXPIRED,
  });

const isNonEmptyString = (value: unknown): value is string =>
  typeof value === "string" && value.length > 0;

const parseTokenItem = (value: unknown): ReviewTokenItem | null => {
  if (!isRecord(value)) {
    return null;
  }
  const {
    categoryId,
    categoryName,
    pricePerKg,
    estimatedWeight,
    lineSubtotal,
    description,
    imageId,
    imageUrl,
  } = value;

  if (
    !isNonEmptyString(categoryId) ||
    !isNonEmptyString(categoryName) ||
    typeof pricePerKg !== "number" ||
    !Number.isFinite(pricePerKg) ||
    pricePerKg <= 0 ||
    typeof estimatedWeight !== "number" ||
    !Number.isFinite(estimatedWeight) ||
    estimatedWeight <= 0 ||
    !isValidDecimalString(lineSubtotal)
  ) {
    return null;
  }
  if (description !== undefined && typeof description !== "string") {
    return null;
  }
  if (imageId !== undefined && !isNonEmptyString(imageId)) {
    return null;
  }
  if (imageUrl !== undefined && !isNonEmptyString(imageUrl)) {
    return null;
  }
  if ((imageId === undefined) !== (imageUrl === undefined)) {
    return null;
  }

  return {
    categoryId,
    categoryName,
    pricePerKg,
    estimatedWeight,
    lineSubtotal,
    ...(description !== undefined ? { description } : {}),
    ...(imageId !== undefined ? { imageId } : {}),
    ...(imageUrl !== undefined ? { imageUrl } : {}),
  };
};

const parsePayload = (value: unknown): ReviewTokenPayload | null => {
  if (!isRecord(value)) {
    return null;
  }
  const {
    version,
    customerId,
    issuedAt,
    expiresAt,
    serviceArea,
    items,
    pickupAddress,
    preferredPickupDate,
    preferredTimeSlot,
    additionalInstructions,
    estimatedFee,
    currency,
  } = value;

  if (
    version !== 1 ||
    !isNonEmptyString(customerId) ||
    typeof issuedAt !== "number" ||
    !Number.isFinite(issuedAt) ||
    typeof expiresAt !== "number" ||
    !Number.isFinite(expiresAt) ||
    expiresAt <= issuedAt ||
    !isRecord(serviceArea) ||
    !isNonEmptyString(serviceArea._id) ||
    !isNonEmptyString(serviceArea.name) ||
    !isNonEmptyString(serviceArea.cityOrDistrict) ||
    !Array.isArray(items) ||
    items.length === 0 ||
    items.length > MAX_CATEGORIES_PER_REQUEST ||
    !isNonEmptyString(pickupAddress) ||
    !isNonEmptyString(preferredPickupDate) ||
    typeof preferredTimeSlot !== "string" ||
    !TIME_SLOT_SET.has(preferredTimeSlot) ||
    (additionalInstructions !== undefined &&
      typeof additionalInstructions !== "string") ||
    typeof estimatedFee !== "number" ||
    !Number.isFinite(estimatedFee) ||
    estimatedFee < 0 ||
    currency !== CURRENCY
  ) {
    return null;
  }

  const parsedItems: ReviewTokenItem[] = [];
  for (const item of items) {
    const parsedItem = parseTokenItem(item);
    if (!parsedItem) {
      return null;
    }
    parsedItems.push(parsedItem);
  }

  return {
    version: 1,
    customerId,
    issuedAt,
    expiresAt,
    serviceArea: {
      _id: serviceArea._id,
      name: serviceArea.name,
      cityOrDistrict: serviceArea.cityOrDistrict,
    },
    items: parsedItems,
    pickupAddress,
    preferredPickupDate,
    preferredTimeSlot: preferredTimeSlot as TimeSlot,
    ...(additionalInstructions !== undefined
      ? { additionalInstructions }
      : {}),
    estimatedFee,
    currency: CURRENCY,
  };
};

const computeSignature = (payloadPart: string, secret: string): string =>
  createHmac("sha256", secret).update(payloadPart).digest("base64url");

export const signReviewToken = (
  data: ReviewTokenData,
  options: {
    secret: string;
    customerId: string;
    now: Date;
    ttlMs?: number;
  },
): { token: string; expiresAt: Date } => {
  if (!options.secret) {
    throw new Error("Review token secret is required");
  }
  if (!isNonEmptyString(options.customerId)) {
    throw new Error("Review token customer ID is required");
  }
  const ttlMs = options.ttlMs ?? REVIEW_TOKEN_TTL_MS;
  const issuedAt = options.now.getTime();
  const expiresAt = issuedAt + ttlMs;
  const payload: ReviewTokenPayload = {
    version: 1,
    customerId: options.customerId,
    issuedAt,
    expiresAt,
    ...data,
  };
  const payloadPart = Buffer.from(JSON.stringify(payload), "utf8").toString(
    "base64url",
  );
  const signature = computeSignature(payloadPart, options.secret);
  return {
    token: `${payloadPart}.${signature}`,
    expiresAt: new Date(expiresAt),
  };
};

export const verifyReviewToken = (
  token: unknown,
  options: { secret: string; customerId: string; now: Date },
): ReviewTokenPayload => {
  if (!options.secret) {
    throw new Error("Review token secret is required");
  }
  if (typeof token !== "string" || !token || token.length > 50_000) {
    throw invalidToken();
  }

  const parts = token.split(".");
  if (parts.length !== 2) {
    throw invalidToken();
  }
  const [payloadPart, signaturePart] = parts;
  if (
    !payloadPart ||
    !signaturePart ||
    !BASE64URL_PATTERN.test(payloadPart) ||
    !BASE64URL_PATTERN.test(signaturePart)
  ) {
    throw invalidToken();
  }

  const expectedSignature = computeSignature(payloadPart, options.secret);
  const providedBuffer = Buffer.from(signaturePart, "utf8");
  const expectedBuffer = Buffer.from(expectedSignature, "utf8");
  if (
    providedBuffer.length !== expectedBuffer.length ||
    !timingSafeEqual(providedBuffer, expectedBuffer)
  ) {
    throw invalidToken();
  }

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(
      Buffer.from(payloadPart, "base64url").toString("utf8"),
    );
  } catch {
    throw invalidToken();
  }

  const payload = parsePayload(parsedJson);
  if (!payload) {
    throw invalidToken();
  }
  if (payload.customerId !== options.customerId) {
    throw invalidToken();
  }
  if (options.now.getTime() >= payload.expiresAt) {
    throw expiredToken();
  }
  return payload;
};
