import type {
  PaymentStatus,
  RequestStatus,
  RequestTimeSlot,
} from "@/types/collection-request";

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
export const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024;
export const ALLOWED_IMAGE_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
] as const;
export const IMAGE_ACCEPT_ATTRIBUTE = ALLOWED_IMAGE_TYPES.join(",");

export interface TimeSlotOption {
  value: RequestTimeSlot;
  label: string;
  range: string;
}

export const TIME_SLOT_OPTIONS: readonly TimeSlotOption[] = [
  {
    value: "MORNING",
    label: "Morning",
    range: "09:00 AM - 12:00 PM",
  },
  {
    value: "AFTERNOON",
    label: "Afternoon",
    range: "12:00 PM - 03:00 PM",
  },
  {
    value: "EVENING",
    label: "Evening",
    range: "03:00 PM - 06:00 PM",
  },
];

export const TIME_SLOT_LABELS: Record<RequestTimeSlot, string> = {
  MORNING: "Morning",
  AFTERNOON: "Afternoon",
  EVENING: "Evening",
};

export const REQUEST_STATUS_LABELS: Record<RequestStatus, string> = {
  REQUESTED: "Requested",
  APPROVED: "Approved",
  REJECTED: "Rejected",
  SCHEDULED: "Scheduled",
  COLLECTED: "Collected",
  AWAITING_PAYMENT: "Awaiting payment",
  PAID: "Paid",
  COMPLETED: "Completed",
  CANCELLED: "Cancelled",
};

export const PAYMENT_STATUS_LABELS: Record<PaymentStatus, string> = {
  UNPAID: "Unpaid",
  PENDING: "Pending",
  PAID: "Paid",
  FAILED: "Failed",
};

const dhakaDateFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: DHAKA_TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

const pickupDateFormatter = new Intl.DateTimeFormat("en-US", {
  timeZone: "UTC",
  weekday: "short",
  month: "short",
  day: "numeric",
  year: "numeric",
});

const reviewExpiryFormatter = new Intl.DateTimeFormat("en-US", {
  timeZone: DHAKA_TIME_ZONE,
  hour: "numeric",
  minute: "2-digit",
});

const dhakaDateTimeFormatter = new Intl.DateTimeFormat("en-US", {
  timeZone: DHAKA_TIME_ZONE,
  month: "short",
  day: "numeric",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
});

const numberFormatter = new Intl.NumberFormat("en-US", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const DATE_ONLY_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

export const parseDateOnly = (value: string): Date | null => {
  const match = DATE_ONLY_PATTERN.exec(value);
  if (!match) {
    return null;
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));

  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null;
  }

  return date;
};

export const isDateOnlyString = (value: string): boolean =>
  parseDateOnly(value) !== null;

export const getDhakaDateString = (date: Date = new Date()): string => {
  const parts = dhakaDateFormatter.formatToParts(date);
  const year = parts.find((part) => part.type === "year")?.value;
  const month = parts.find((part) => part.type === "month")?.value;
  const day = parts.find((part) => part.type === "day")?.value;

  if (!year || !month || !day) {
    throw new Error("Unable to determine the current Asia/Dhaka date");
  }

  return `${year}-${month}-${day}`;
};

export const addDaysToDateString = (
  dateString: string,
  days: number,
): string => {
  const date = parseDateOnly(dateString);
  if (!date) {
    throw new Error("Invalid date string");
  }

  const shifted = new Date(date.getTime() + days * 24 * 60 * 60 * 1000);
  const year = shifted.getUTCFullYear();
  const month = String(shifted.getUTCMonth() + 1).padStart(2, "0");
  const day = String(shifted.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

export const differenceInCalendarDays = (
  fromDateString: string,
  toDateString: string,
): number => {
  const from = parseDateOnly(fromDateString);
  const to = parseDateOnly(toDateString);
  if (!from || !to) {
    throw new Error("Invalid date string");
  }

  return Math.round((to.getTime() - from.getTime()) / (24 * 60 * 60 * 1000));
};

export const getPickupDateWindow = (
  now: Date = new Date(),
): { today: string; minDate: string; maxDate: string } => {
  const today = getDhakaDateString(now);
  return {
    today,
    minDate: addDaysToDateString(today, MIN_PICKUP_DAYS_AHEAD),
    maxDate: addDaysToDateString(today, MAX_PICKUP_DAYS_AHEAD),
  };
};

export const isPickupDateWithinWindow = (
  pickupDate: string,
  now: Date = new Date(),
): boolean => {
  if (!parseDateOnly(pickupDate)) {
    return false;
  }

  const today = getDhakaDateString(now);
  const difference = differenceInCalendarDays(today, pickupDate);
  return (
    difference >= MIN_PICKUP_DAYS_AHEAD &&
    difference <= MAX_PICKUP_DAYS_AHEAD
  );
};

export const formatBdt = (value: number): string => {
  const safeValue = Number.isFinite(value) ? value : 0;
  return `BDT ${numberFormatter.format(safeValue)}`;
};

export const formatLineSubtotal = (value: string): string => {
  const trimmed = value.trim();
  if (!trimmed) {
    return "BDT 0";
  }
  return `BDT ${trimmed}`;
};

export const formatPricePerKg = (value: number): string => formatBdt(value);

export const formatPickupDate = (value: string): string => {
  const date = parseDateOnly(value);
  return date ? pickupDateFormatter.format(date) : value;
};

export const formatReviewExpiry = (value: string): string => {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return value;
  }
  return `${reviewExpiryFormatter.format(date)} (Dhaka time)`;
};

export const formatDhakaDateTime = (value: string | undefined): string => {
  if (!value) {
    return "—";
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return "—";
  }
  return `${dhakaDateTimeFormatter.format(date)} (Dhaka time)`;
};

export const getTimeSlotOption = (
  slot: RequestTimeSlot,
): TimeSlotOption | undefined =>
  TIME_SLOT_OPTIONS.find((option) => option.value === slot);

export const getTimeSlotLabel = (slot: RequestTimeSlot): string =>
  TIME_SLOT_LABELS[slot] ?? slot;
