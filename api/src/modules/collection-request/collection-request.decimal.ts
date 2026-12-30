interface ParsedDecimal {
  negative: boolean;
  digits: bigint;
  scale: number;
}

const expandExponential = (input: string): string => {
  if (!/[eE]/.test(input)) {
    return input;
  }
  const match = /^([+-]?)(\d+)(?:\.(\d+))?[eE]([+-]?\d+)$/.exec(input.trim());
  if (!match) {
    throw new Error("Invalid decimal value");
  }
  const [, sign, integerPart, fractionPart = "", exponentText] = match;
  const exponent = Number(exponentText);
  if (!Number.isSafeInteger(exponent)) {
    throw new Error("Invalid decimal exponent");
  }
  const digits = `${integerPart}${fractionPart}`;
  const pointIndex = integerPart.length + exponent;
  let plain: string;
  if (pointIndex <= 0) {
    plain = `0.${"0".repeat(-pointIndex)}${digits}`;
  } else if (pointIndex >= digits.length) {
    plain = `${digits}${"0".repeat(pointIndex - digits.length)}`;
  } else {
    plain = `${digits.slice(0, pointIndex)}.${digits.slice(pointIndex)}`;
  }
  return `${sign === "-" ? "-" : ""}${plain}`;
};

export const decimalToPlainString = (value: string | number): string => {
  if (typeof value === "number") {
    if (!Number.isFinite(value)) {
      throw new Error("Decimal value must be finite");
    }
    return expandExponential(String(value));
  }
  if (typeof value !== "string") {
    throw new Error("Decimal value must be a string or number");
  }
  return expandExponential(value.trim());
};

export const isValidDecimalString = (value: unknown): value is string => {
  if (typeof value !== "string" || !value.trim()) {
    return false;
  }
  try {
    const plain = decimalToPlainString(value);
    return /^[+-]?\d+(?:\.\d+)?$/.test(plain);
  } catch {
    return false;
  }
};

export const parseDecimal = (value: string | number): ParsedDecimal => {
  const plain = decimalToPlainString(value);
  const match = /^([+-]?)(\d+)(?:\.(\d+))?$/.exec(plain);
  if (!match) {
    throw new Error("Invalid decimal value");
  }
  const [, sign, integerPart, fractionPart = ""] = match;
  const combined = `${integerPart}${fractionPart}`.replace(/^0+(?=\d)/, "");
  return {
    negative: sign === "-" && !/^0*$/.test(combined),
    digits: BigInt(combined || "0"),
    scale: fractionPart.length,
  };
};

const formatParsedDecimal = (parsed: ParsedDecimal): string => {
  const rawDigits = parsed.digits.toString();
  let integerPart: string;
  let fractionPart: string;

  if (parsed.scale === 0) {
    integerPart = rawDigits;
    fractionPart = "";
  } else {
    const padded = rawDigits.padStart(parsed.scale + 1, "0");
    integerPart = padded.slice(0, padded.length - parsed.scale);
    fractionPart = padded.slice(padded.length - parsed.scale);
  }

  integerPart = integerPart.replace(/^0+(?=\d)/, "") || "0";
  fractionPart = fractionPart.replace(/0+$/, "");

  const sign = parsed.negative && !(parsed.digits === 0n) ? "-" : "";
  return fractionPart ? `${sign}${integerPart}.${fractionPart}` : `${sign}${integerPart}`;
};

const pow10 = (exponent: number): bigint => 10n ** BigInt(exponent);

export const multiplyDecimals = (
  left: string | number,
  right: string | number,
): string => {
  const a = parseDecimal(left);
  const b = parseDecimal(right);
  return formatParsedDecimal({
    negative: a.negative !== b.negative,
    digits: a.digits * b.digits,
    scale: a.scale + b.scale,
  });
};

export const addDecimals = (values: Array<string | number>): string => {
  if (values.length === 0) {
    return "0";
  }
  const parsed = values.map(parseDecimal);
  const targetScale = Math.max(...parsed.map((item) => item.scale));
  let total = 0n;
  for (const item of parsed) {
    const scaled =
      item.digits * pow10(targetScale - item.scale) * (item.negative ? -1n : 1n);
    total += scaled;
  }
  const negative = total < 0n;
  const absolute = negative ? -total : total;
  return formatParsedDecimal({ negative, digits: absolute, scale: targetScale });
};

const roundHalfUp = (parsed: ParsedDecimal): string => {
  const targetScale = 2;
  let scaledDigits: bigint;

  if (parsed.scale <= targetScale) {
    scaledDigits = parsed.digits * pow10(targetScale - parsed.scale);
  } else {
    const divisor = pow10(parsed.scale - targetScale);
    const quotient = parsed.digits / divisor;
    const remainder = parsed.digits % divisor;
    scaledDigits = remainder * 2n >= divisor ? quotient + 1n : quotient;
  }

  const rawDigits = scaledDigits.toString().padStart(targetScale + 1, "0");
  const integerPart = rawDigits.slice(0, rawDigits.length - targetScale);
  const fractionPart = rawDigits.slice(rawDigits.length - targetScale);
  const sign = parsed.negative && scaledDigits !== 0n ? "-" : "";
  return `${sign}${integerPart}.${fractionPart}`;
};

/** Rounds a decimal value half-up to exactly two decimal places, returned as a string. */
export const roundDecimalToTwoDecimalString = (
  value: string | number,
): string => roundHalfUp(parseDecimal(value));

/** Rounds a decimal value half-up to two decimal places for numeric BDT storage. */
export const roundDecimalToTwoDecimals = (value: string | number): number =>
  Number(roundDecimalToTwoDecimalString(value));

export const countDecimalPlaces = (value: number): number => {
  const plain = decimalToPlainString(value);
  const match = /^[+-]?\d+(?:\.(\d+))?$/.exec(plain);
  if (!match) {
    throw new Error("Invalid decimal value");
  }
  return (match[1] ?? "").replace(/0+$/, "").length;
};

export const hasAtMostDecimalPlaces = (
  value: number,
  maxDecimalPlaces: number,
): boolean => countDecimalPlaces(value) <= maxDecimalPlaces;
