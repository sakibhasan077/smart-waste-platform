export const CURRENCY = "BDT" as const;

export const MAX_CATEGORIES_PER_REQUEST = 10;

export const MIN_WEIGHT_KG = 0.1;
export const MAX_WEIGHT_KG = 1000;
export const MAX_WEIGHT_DECIMALS = 2;

export const PICKUP_ADDRESS_MAX_LENGTH = 500;
export const ITEM_DESCRIPTION_MAX_LENGTH = 500;
export const ADDITIONAL_INSTRUCTIONS_MAX_LENGTH = 1000;

export const MIN_PICKUP_DAYS_AHEAD = 1;
export const MAX_PICKUP_DAYS_AHEAD = 30;

export const DHAKA_TIME_ZONE = "Asia/Dhaka";

export const TIME_SLOT_VALUES = [
  "MORNING",
  "AFTERNOON",
  "EVENING",
] as const;

export type TimeSlot = (typeof TIME_SLOT_VALUES)[number];

export interface TimeSlotDefinition {
  value: TimeSlot;
  label: string;
  startTime: string;
  endTime: string;
  displayRange: string;
}

export const TIME_SLOTS: Record<TimeSlot, TimeSlotDefinition> = {
  MORNING: {
    value: "MORNING",
    label: "Morning",
    startTime: "09:00",
    endTime: "12:00",
    displayRange: "09:00 AM - 12:00 PM",
  },
  AFTERNOON: {
    value: "AFTERNOON",
    label: "Afternoon",
    startTime: "12:00",
    endTime: "15:00",
    displayRange: "12:00 PM - 03:00 PM",
  },
  EVENING: {
    value: "EVENING",
    label: "Evening",
    startTime: "15:00",
    endTime: "18:00",
    displayRange: "03:00 PM - 06:00 PM",
  },
};

export const REQUEST_STATUSES = [
  "REQUESTED",
  "APPROVED",
  "REJECTED",
  "SCHEDULED",
  "COLLECTED",
  "AWAITING_PAYMENT",
  "PAID",
  "COMPLETED",
  "CANCELLED",
] as const;

export type RequestStatus = (typeof REQUEST_STATUSES)[number];

export const PAYMENT_STATUSES = [
  "UNPAID",
  "PENDING",
  "PAID",
  "FAILED",
] as const;

export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

export const INITIAL_REQUEST_STATUS: RequestStatus = "REQUESTED";
export const INITIAL_PAYMENT_STATUS: PaymentStatus = "UNPAID";

export const REQUEST_NUMBER_PREFIX = "ECO";
export const REQUEST_NUMBER_SEQUENCE_WIDTH = 4;
export const MAX_REQUEST_NUMBER_RETRIES = 5;

export const IDEMPOTENCY_KEY_MAX_LENGTH = 200;
export const MANAGEMENT_REASON_MAX_LENGTH = 500;

export const REVIEW_TOKEN_TTL_MS = 30 * 60 * 1000;
export const IDEMPOTENCY_LEASE_MS = 30 * 1000;
export const IDEMPOTENCY_POLL_ATTEMPTS = 2;
export const IDEMPOTENCY_POLL_DELAY_MS = 25;

export const IMAGE_STATUSES = ["AVAILABLE", "CLAIMED"] as const;
export type ImageStatus = (typeof IMAGE_STATUSES)[number];

export const SUBMISSION_STATUSES = ["PROCESSING", "COMPLETED"] as const;
export type SubmissionStatus = (typeof SUBMISSION_STATUSES)[number];

export const ASSIGNMENT_ACTIONS = ["ASSIGNED", "REASSIGNED", "UNASSIGNED"] as const;
export type AssignmentAction = (typeof ASSIGNMENT_ACTIONS)[number];

export const DEACTIVATION_UNASSIGN_STATUSES = [
  "APPROVED",
  "SCHEDULED",
  "COLLECTED",
  "AWAITING_PAYMENT",
  "PAID",
] as const;

export const SUPPORTED_IMAGE_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
] as const;

export const ERROR_CODES = {
  VALIDATION_ERROR: "VALIDATION_ERROR",
  REVIEW_TOKEN_INVALID: "REVIEW_TOKEN_INVALID",
  REVIEW_EXPIRED: "REVIEW_EXPIRED",
  REVIEW_STALE: "REVIEW_STALE",
  AUTH_REQUIRED: "AUTH_REQUIRED",
  FORBIDDEN: "FORBIDDEN",
  CUSTOMER_PROFILE_INCOMPLETE: "CUSTOMER_PROFILE_INCOMPLETE",
  CATEGORY_NOT_FOUND: "CATEGORY_NOT_FOUND",
  SERVICE_AREA_NOT_FOUND: "SERVICE_AREA_NOT_FOUND",
  CATEGORY_INACTIVE: "CATEGORY_INACTIVE",
  SERVICE_AREA_INACTIVE: "SERVICE_AREA_INACTIVE",
  IMAGE_INVALID: "IMAGE_INVALID",
  IMAGE_UNAVAILABLE: "IMAGE_UNAVAILABLE",
  IDEMPOTENCY_KEY_REQUIRED: "IDEMPOTENCY_KEY_REQUIRED",
  IDEMPOTENCY_CONFLICT: "IDEMPOTENCY_CONFLICT",
  REQUEST_IN_PROGRESS: "REQUEST_IN_PROGRESS",
  REQUEST_NOT_FOUND: "REQUEST_NOT_FOUND",
  REQUEST_CONFLICT: "REQUEST_CONFLICT",
  OPERATOR_NOT_FOUND: "OPERATOR_NOT_FOUND",
  OPERATOR_INACTIVE: "OPERATOR_INACTIVE",
  REQUEST_NUMBER_ALLOCATION_FAILED: "REQUEST_NUMBER_ALLOCATION_FAILED",
  INTERNAL_ERROR: "INTERNAL_ERROR",
} as const;
