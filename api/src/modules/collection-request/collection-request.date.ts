import { DHAKA_TIME_ZONE } from "./collection-request.constants.js";

const dhakaDateFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: DHAKA_TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

const DATE_ONLY_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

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

export const parseDateOnly = (value: string): Date | null => {
  const match = DATE_ONLY_PATTERN.exec(value);
  if (!match) {
    return null;
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const timestamp = Date.UTC(year, month - 1, day);
  const date = new Date(timestamp);
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null;
  }
  return date;
};

export const addDaysToDateString = (dateString: string, days: number): string => {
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

export const isPickupDateWithinWindow = (
  pickupDate: string,
  now: Date,
  minDaysAhead: number,
  maxDaysAhead: number,
): boolean => {
  if (!parseDateOnly(pickupDate)) {
    return false;
  }
  const today = getDhakaDateString(now);
  const difference = differenceInCalendarDays(today, pickupDate);
  return difference >= minDaysAhead && difference <= maxDaysAhead;
};
