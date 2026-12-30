import {
  addDecimals,
  multiplyDecimals,
  roundDecimalToTwoDecimals,
} from "./collection-request.decimal.js";

export interface PricedItemInput {
  pricePerKg: number;
  estimatedWeight: number;
}

/** Exact unrounded line subtotal in BDT, represented as a canonical decimal string. */
export const calculateLineSubtotal = (
  pricePerKg: number,
  estimatedWeight: number,
): string => multiplyDecimals(pricePerKg, estimatedWeight);

export interface RequestPricingResult {
  lineSubtotals: string[];
  estimatedFee: number;
}

/**
 * Sums exact unrounded line subtotals and rounds only the final total once
 * (half-up) to two decimal places.
 */
export const calculateRequestPricing = (
  items: PricedItemInput[],
): RequestPricingResult => {
  const lineSubtotals = items.map((item) =>
    calculateLineSubtotal(item.pricePerKg, item.estimatedWeight),
  );
  const exactTotal = addDecimals(lineSubtotals);
  return {
    lineSubtotals,
    estimatedFee: roundDecimalToTwoDecimals(exactTotal),
  };
};
