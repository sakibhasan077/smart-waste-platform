import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import test from "node:test";
import AppError from "../../errors/AppError.js";
import { ERROR_CODES } from "./collection-request.constants.js";
import {
  signReviewToken,
  verifyReviewToken,
  type ReviewTokenData,
} from "./collection-request.review-token.js";
import { TEST_SECRET } from "./collection-request.test-helpers.js";

const now = new Date("2026-12-30T06:00:00.000Z");

const makeData = (): ReviewTokenData => ({
  serviceArea: {
    _id: "0000000000000000000000a1",
    name: "Dhanmondi",
    cityOrDistrict: "Dhaka",
  },
  items: [
    {
      categoryId: "0000000000000000000000c1",
      categoryName: "Paper",
      pricePerKg: 10.5,
      estimatedWeight: 2,
      lineSubtotal: "21",
      description: "Clean paper",
      imageId: "0000000000000000000000b1",
      imageUrl: "https://i.ibb.co/example/paper.png",
    },
  ],
  pickupAddress: "House 12, Road 5, Dhanmondi",
  preferredPickupDate: "2026-12-31",
  preferredTimeSlot: "MORNING",
  additionalInstructions: "Call before arriving",
  estimatedFee: 21,
  currency: "BDT",
});

const assertTokenError = (
  action: () => unknown,
  statusCode: number,
  code: string,
) => {
  let caught: unknown;
  try {
    action();
  } catch (error) {
    caught = error;
  }
  assert.ok(caught instanceof AppError, "expected an AppError");
  assert.equal(caught.statusCode, statusCode);
  assert.equal(caught.code, code);
};

test("review tokens round-trip for the same customer before expiry", () => {
  const data = makeData();
  const { token, expiresAt } = signReviewToken(data, {
    secret: TEST_SECRET,
    customerId: "customer-1",
    now,
  });
  assert.equal(expiresAt.getTime(), now.getTime() + 30 * 60 * 1000);
  assert.match(token, /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/);

  const payload = verifyReviewToken(token, {
    secret: TEST_SECRET,
    customerId: "customer-1",
    now: new Date(now.getTime() + 29 * 60 * 1000),
  });
  assert.equal(payload.customerId, "customer-1");
  assert.equal(payload.version, 1);
  assert.deepEqual(payload.serviceArea, data.serviceArea);
  assert.deepEqual(payload.items, data.items);
  assert.equal(payload.estimatedFee, 21);
  assert.equal(payload.currency, "BDT");
});

test("malformed, tampered, or foreign-customer review tokens return 400 REVIEW_TOKEN_INVALID", () => {
  const { token } = signReviewToken(makeData(), {
    secret: TEST_SECRET,
    customerId: "customer-1",
    now,
  });

  const [payloadPart, signaturePart] = token.split(".");
  const tamperedPayload = `${Buffer.from(
    JSON.stringify({ ...makeData(), estimatedFee: 1 }),
    "utf8",
  ).toString("base64url")}.${signaturePart}`;
  const tamperedSignature = `${payloadPart}.${signaturePart.slice(0, -1)}A`;

  const invalidTokens: unknown[] = [
    undefined,
    null,
    "",
    123,
    "not-a-token",
    "a.b.c",
    ".signature",
    "payload.",
    `${payloadPart}.not*base64`,
    tamperedPayload,
    tamperedSignature,
  ];
  for (const invalidToken of invalidTokens) {
    assertTokenError(
      () =>
        verifyReviewToken(invalidToken, {
          secret: TEST_SECRET,
          customerId: "customer-1",
          now,
        }),
      400,
      ERROR_CODES.REVIEW_TOKEN_INVALID,
    );
  }

  assertTokenError(
    () =>
      verifyReviewToken(token, {
        secret: TEST_SECRET,
        customerId: "another-customer",
        now,
      }),
    400,
    ERROR_CODES.REVIEW_TOKEN_INVALID,
  );

  // Correctly signed but structurally invalid payloads are also invalid tokens.
  const invalidPayload = Buffer.from(
    JSON.stringify({ version: 2, customerId: "customer-1" }),
    "utf8",
  ).toString("base64url");
  const invalidSignature = createHmac("sha256", TEST_SECRET)
    .update(invalidPayload)
    .digest("base64url");
  assertTokenError(
    () =>
      verifyReviewToken(`${invalidPayload}.${invalidSignature}`, {
        secret: TEST_SECRET,
        customerId: "customer-1",
        now,
      }),
    400,
    ERROR_CODES.REVIEW_TOKEN_INVALID,
  );
});

test("valid but expired review tokens return 409 REVIEW_EXPIRED", () => {
  const { token, expiresAt } = signReviewToken(makeData(), {
    secret: TEST_SECRET,
    customerId: "customer-1",
    now,
  });

  assertTokenError(
    () =>
      verifyReviewToken(token, {
        secret: TEST_SECRET,
        customerId: "customer-1",
        now: expiresAt,
      }),
    409,
    ERROR_CODES.REVIEW_EXPIRED,
  );
  assertTokenError(
    () =>
      verifyReviewToken(token, {
        secret: TEST_SECRET,
        customerId: "customer-1",
        now: new Date(expiresAt.getTime() + 60_000),
      }),
    409,
    ERROR_CODES.REVIEW_EXPIRED,
  );

  // A token signed with a different secret is invalid even if unexpired.
  assertTokenError(
    () =>
      verifyReviewToken(token, {
        secret: "another-secret",
        customerId: "customer-1",
        now,
      }),
    400,
    ERROR_CODES.REVIEW_TOKEN_INVALID,
  );
});
