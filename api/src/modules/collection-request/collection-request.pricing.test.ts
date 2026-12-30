import assert from "node:assert/strict";
import test from "node:test";
import {
  addDecimals,
  hasAtMostDecimalPlaces,
  isValidDecimalString,
  multiplyDecimals,
  roundDecimalToTwoDecimalString,
  roundDecimalToTwoDecimals,
} from "./collection-request.decimal.js";
import {
  calculateLineSubtotal,
  calculateRequestPricing,
} from "./collection-request.pricing.js";

test("decimal arithmetic is exact for BDT line subtotals", () => {
  assert.equal(multiplyDecimals(0.1, 0.2), "0.02");
  assert.equal(multiplyDecimals("10.50", 2), "21");
  assert.equal(calculateLineSubtotal(3.333, 0.1), "0.3333");
  assert.equal(calculateLineSubtotal(999.99, 1000), "999990");
  assert.equal(addDecimals(["0.1", "0.2"]), "0.3");
  assert.equal(addDecimals(["0.3333", "0.3333", "0.3333"]), "0.9999");
  assert.equal(addDecimals([]), "0");
  assert.equal(isValidDecimalString("12.3400"), true);
  assert.equal(isValidDecimalString("abc"), false);
  assert.equal(hasAtMostDecimalPlaces(1.2, 2), true);
  assert.equal(hasAtMostDecimalPlaces(1.234, 2), false);
});

test("only the final estimated total is rounded, half-up to two decimals", () => {
  const pricing = calculateRequestPricing([
    { pricePerKg: 3.333, estimatedWeight: 0.1 },
    { pricePerKg: 3.333, estimatedWeight: 0.1 },
    { pricePerKg: 3.333, estimatedWeight: 0.1 },
  ]);
  assert.deepEqual(pricing.lineSubtotals, ["0.3333", "0.3333", "0.3333"]);
  assert.equal(pricing.estimatedFee, 1);

  const roundedPerLineWouldDiffer = calculateRequestPricing([
    { pricePerKg: 1.005, estimatedWeight: 1 },
    { pricePerKg: 1.005, estimatedWeight: 1 },
  ]);
  assert.deepEqual(roundedPerLineWouldDiffer.lineSubtotals, ["1.005", "1.005"]);
  assert.equal(roundedPerLineWouldDiffer.estimatedFee, 2.01);

  assert.equal(roundDecimalToTwoDecimalString("1.005"), "1.01");
  assert.equal(roundDecimalToTwoDecimalString("2.675"), "2.68");
  assert.equal(roundDecimalToTwoDecimalString("10.5"), "10.50");
  assert.equal(roundDecimalToTwoDecimals("0.9999"), 1);
  assert.equal(roundDecimalToTwoDecimals("100.555"), 100.56);
});

test("pricing avoids floating point drift across many lines", () => {
  const items = Array.from({ length: 10 }, () => ({
    pricePerKg: 0.1,
    estimatedWeight: 0.3,
  }));
  const pricing = calculateRequestPricing(items);
  assert.deepEqual(pricing.lineSubtotals, Array(10).fill("0.03"));
  assert.equal(pricing.estimatedFee, 0.3);

  const fractional = calculateRequestPricing([
    { pricePerKg: 1.1, estimatedWeight: 0.1 },
    { pricePerKg: 2.2, estimatedWeight: 0.1 },
    { pricePerKg: 3.3, estimatedWeight: 0.1 },
  ]);
  assert.deepEqual(fractional.lineSubtotals, ["0.11", "0.22", "0.33"]);
  assert.equal(fractional.estimatedFee, 0.66);
});
