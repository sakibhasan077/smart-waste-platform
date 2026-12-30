import {
  REQUEST_NUMBER_PREFIX,
  REQUEST_NUMBER_SEQUENCE_WIDTH,
} from "./collection-request.constants.js";

export const formatRequestNumber = (
  dhakaDate: string,
  sequence: number,
): string => {
  const dateDigits = dhakaDate.replace(/-/g, "");
  return `${REQUEST_NUMBER_PREFIX}-${dateDigits}-${String(sequence).padStart(
    REQUEST_NUMBER_SEQUENCE_WIDTH,
    "0",
  )}`;
};
