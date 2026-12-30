import assert from "node:assert/strict";
import test from "node:test";
import AppError from "../../errors/AppError.js";
import {
  ADDITIONAL_INSTRUCTIONS_MAX_LENGTH,
  ERROR_CODES,
  ITEM_DESCRIPTION_MAX_LENGTH,
  MAX_CATEGORIES_PER_REQUEST,
  PICKUP_ADDRESS_MAX_LENGTH,
  TIME_SLOTS,
} from "./collection-request.constants.js";
import { getDhakaDateString } from "./collection-request.date.js";
import {
  normalizeAdminRequestListQuery,
  normalizeCreateRequestInput,
  normalizeIdempotencyKey,
  normalizePreviewRequestInput,
} from "./collection-request.validation.js";
import {
  TEST_NOW,
  makeObjectId,
  makeValidRequestInput,
} from "./collection-request.test-helpers.js";

const areaId = String(makeObjectId("a1"));
const categoryId = String(makeObjectId("c1"));
const imageId = String(makeObjectId("b1"));

const assertValidationError = (
  action: () => unknown,
  messagePattern?: RegExp,
): AppError => {
  let caught: unknown;
  try {
    action();
  } catch (error) {
    caught = error;
  }
  assert.ok(caught instanceof AppError, "expected an AppError");
  assert.equal(caught.statusCode, 400);
  assert.equal(caught.code, ERROR_CODES.VALIDATION_ERROR);
  if (messagePattern) {
    assert.match(caught.message, messagePattern);
  }
  return caught;
};

test("request input validation enforces exact text limits and trims input", () => {
  const base = makeValidRequestInput(areaId, categoryId, {
    pickupAddress: `  ${"A".repeat(PICKUP_ADDRESS_MAX_LENGTH)}  `,
    description: `  ${"D".repeat(ITEM_DESCRIPTION_MAX_LENGTH)}  `,
    additionalInstructions: `  ${"I".repeat(ADDITIONAL_INSTRUCTIONS_MAX_LENGTH)}  `,
  });

  const normalized = normalizePreviewRequestInput(base, TEST_NOW);
  assert.equal(normalized.pickupAddress.length, PICKUP_ADDRESS_MAX_LENGTH);
  assert.equal(
    normalized.items[0].description?.length,
    ITEM_DESCRIPTION_MAX_LENGTH,
  );
  assert.equal(
    normalized.additionalInstructions?.length,
    ADDITIONAL_INSTRUCTIONS_MAX_LENGTH,
  );

  assertValidationError(
    () =>
      normalizePreviewRequestInput(
        makeValidRequestInput(areaId, categoryId, {
          pickupAddress: "A".repeat(PICKUP_ADDRESS_MAX_LENGTH + 1),
        }),
        TEST_NOW,
      ),
    /pickupAddress must be at most 500 characters/,
  );
  assertValidationError(
    () =>
      normalizePreviewRequestInput(
        makeValidRequestInput(areaId, categoryId, {
          description: "D".repeat(ITEM_DESCRIPTION_MAX_LENGTH + 1),
        }),
        TEST_NOW,
      ),
    /description must be at most 500 characters/,
  );
  assertValidationError(
    () =>
      normalizePreviewRequestInput(
        makeValidRequestInput(areaId, categoryId, {
          additionalInstructions: "I".repeat(
            ADDITIONAL_INSTRUCTIONS_MAX_LENGTH + 1,
          ),
        }),
        TEST_NOW,
      ),
    /additionalInstructions must be at most 1000 characters/,
  );
  assertValidationError(
    () =>
      normalizePreviewRequestInput(
        makeValidRequestInput(areaId, categoryId, { pickupAddress: "   " }),
        TEST_NOW,
      ),
    /pickupAddress is required/,
  );
});

test("request input validation accepts weight boundaries with at most two decimals", () => {
  const validWeights = [0.1, 0.25, 12.34, 1000];
  for (const estimatedWeight of validWeights) {
    const input = normalizePreviewRequestInput(
      makeValidRequestInput(areaId, categoryId, { estimatedWeight }),
      TEST_NOW,
    );
    assert.equal(input.items[0].estimatedWeight, estimatedWeight);
  }

  for (const estimatedWeight of [0.09, 1000.01, 0, -1, 5.123, 1e-7]) {
    assertValidationError(() =>
      normalizePreviewRequestInput(
        makeValidRequestInput(areaId, categoryId, { estimatedWeight }),
        TEST_NOW,
      ),
    );
  }
  assertValidationError(() =>
    normalizePreviewRequestInput(
      makeValidRequestInput(areaId, categoryId, {
        estimatedWeight: "2" as unknown as number,
      }),
      TEST_NOW,
    ),
  );
  assertValidationError(() =>
    normalizePreviewRequestInput(
      makeValidRequestInput(areaId, categoryId, {
        estimatedWeight: Number.NaN,
      }),
      TEST_NOW,
    ),
  );
});

test("request input validation enforces category count, duplicate items, and fields", () => {
  const nineIds = Array.from({ length: 9 }, (_, index) =>
    String(makeObjectId(`c${index + 2}`)),
  );
  const base = makeValidRequestInput(areaId, categoryId);
  const tenItems = [
    ...base.items,
    ...nineIds.map((id) => ({ categoryId: id, estimatedWeight: 1 })),
  ];
  const normalizedTen = normalizePreviewRequestInput(
    { ...base, items: tenItems },
    TEST_NOW,
  );
  assert.equal(normalizedTen.items.length, MAX_CATEGORIES_PER_REQUEST);
  assert.deepEqual(
    normalizedTen.items.map((item) => item.categoryId),
    [...normalizedTen.items.map((item) => item.categoryId)].sort(),
  );

  assertValidationError(
    () =>
      normalizePreviewRequestInput(
        {
          ...base,
          items: [
            ...tenItems,
            { categoryId: String(makeObjectId("ff")), estimatedWeight: 1 },
          ],
        },
        TEST_NOW,
      ),
    /at most 10 categories/,
  );
  assertValidationError(
    () => normalizePreviewRequestInput({ ...base, items: [] }, TEST_NOW),
    /At least one category item is required/,
  );
  assertValidationError(
    () =>
      normalizePreviewRequestInput(
        {
          ...base,
          items: [
            { categoryId, estimatedWeight: 1 },
            { categoryId, estimatedWeight: 2 },
          ],
        },
        TEST_NOW,
      ),
    /Each category may appear only once/,
  );
  assertValidationError(
    () =>
      normalizePreviewRequestInput(
        {
          ...base,
          items: [
            { categoryId, estimatedWeight: 1, imageId },
            {
              categoryId: String(makeObjectId("c2")),
              estimatedWeight: 1,
              imageId,
            },
          ],
        },
        TEST_NOW,
      ),
    /Each image may be attached to only one category/,
  );

  assertValidationError(() =>
    normalizePreviewRequestInput(
      { ...base, pricePerKg: 1 },
      TEST_NOW,
    ),
  );
  assertValidationError(() =>
    normalizePreviewRequestInput(
      { ...base, customerId: "attacker" },
      TEST_NOW,
    ),
  );
  assertValidationError(() =>
    normalizePreviewRequestInput(
      { ...base, estimatedFee: 1 },
      TEST_NOW,
    ),
  );
  assertValidationError(() =>
    normalizePreviewRequestInput(
      { ...base, serviceAreaId: "invalid-id" },
      TEST_NOW,
    ),
  );
  assertValidationError(() =>
    normalizePreviewRequestInput(
      {
        ...base,
        items: [{ categoryId, estimatedWeight: 1, imageId: "not-an-id" }],
      },
      TEST_NOW,
    ),
  );
  assertValidationError(() =>
    normalizePreviewRequestInput(
      {
        ...base,
        items: [
          {
            categoryId,
            estimatedWeight: 1,
            description: "ok",
            extra: true,
          },
        ],
      },
      TEST_NOW,
    ),
  );
});

test("request input validation enforces pickup date window in Asia/Dhaka", () => {
  const validDates = ["2026-12-31", "2027-01-29"];
  for (const preferredPickupDate of validDates) {
    const input = normalizePreviewRequestInput(
      makeValidRequestInput(areaId, categoryId, { preferredPickupDate }),
      TEST_NOW,
    );
    assert.equal(input.preferredPickupDate, preferredPickupDate);
  }

  for (const preferredPickupDate of [
    "2026-12-30",
    "2026-12-29",
    "2027-01-30",
    "2026-02-30",
    "31-12-2026",
  ]) {
    assertValidationError(() =>
      normalizePreviewRequestInput(
        makeValidRequestInput(areaId, categoryId, { preferredPickupDate }),
        TEST_NOW,
      ),
    );
  }

  // 2026-12-30T18:30Z is already 2026-12-31 00:30 in Asia/Dhaka.
  const dhakaBoundaryNow = new Date("2026-12-30T18:30:00.000Z");
  assert.equal(getDhakaDateString(dhakaBoundaryNow), "2026-12-31");
  assertValidationError(() =>
    normalizePreviewRequestInput(
      makeValidRequestInput(areaId, categoryId, {
        preferredPickupDate: "2026-12-31",
      }),
      dhakaBoundaryNow,
    ),
  );
  const nextDay = normalizePreviewRequestInput(
    makeValidRequestInput(areaId, categoryId, {
      preferredPickupDate: "2027-01-01",
    }),
    dhakaBoundaryNow,
  );
  assert.equal(nextDay.preferredPickupDate, "2027-01-01");
});

test("request input validation accepts only the fixed time slots", () => {
  assert.deepEqual(
    {
      MORNING: {
        startTime: TIME_SLOTS.MORNING.startTime,
        endTime: TIME_SLOTS.MORNING.endTime,
        displayRange: TIME_SLOTS.MORNING.displayRange,
      },
      AFTERNOON: {
        startTime: TIME_SLOTS.AFTERNOON.startTime,
        endTime: TIME_SLOTS.AFTERNOON.endTime,
        displayRange: TIME_SLOTS.AFTERNOON.displayRange,
      },
      EVENING: {
        startTime: TIME_SLOTS.EVENING.startTime,
        endTime: TIME_SLOTS.EVENING.endTime,
        displayRange: TIME_SLOTS.EVENING.displayRange,
      },
    },
    {
      MORNING: {
        startTime: "09:00",
        endTime: "12:00",
        displayRange: "09:00 AM - 12:00 PM",
      },
      AFTERNOON: {
        startTime: "12:00",
        endTime: "15:00",
        displayRange: "12:00 PM - 03:00 PM",
      },
      EVENING: {
        startTime: "15:00",
        endTime: "18:00",
        displayRange: "03:00 PM - 06:00 PM",
      },
    },
  );

  for (const slot of ["MORNING", "AFTERNOON", "EVENING"] as const) {
    const input = normalizePreviewRequestInput(
      makeValidRequestInput(areaId, categoryId, { preferredTimeSlot: slot }),
      TEST_NOW,
    );
    assert.equal(input.preferredTimeSlot, slot);
  }
  for (const slot of ["morning", "NIGHT", "", "MIDDAY"]) {
    assertValidationError(() =>
      normalizePreviewRequestInput(
        makeValidRequestInput(areaId, categoryId, {
          preferredTimeSlot: slot as "MORNING",
        }),
        TEST_NOW,
      ),
    );
  }
});

test("create input allows reviewToken while preview input rejects it", () => {
  const base = makeValidRequestInput(areaId, categoryId);
  const createPayload = normalizeCreateRequestInput(
    { ...base, reviewToken: "token-value" },
    TEST_NOW,
  );
  assert.equal(createPayload.reviewToken, "token-value");
  assert.deepEqual(createPayload.input, normalizePreviewRequestInput(base, TEST_NOW));

  assertValidationError(() =>
    normalizePreviewRequestInput({ ...base, reviewToken: "token-value" }, TEST_NOW),
  );
});

test("idempotency key and admin list query validation enforce boundaries", () => {
  assert.equal(normalizeIdempotencyKey("  key-123  "), "key-123");
  for (const value of [undefined, null, "", "   ", "x".repeat(201)]) {
    let caught: unknown;
    try {
      normalizeIdempotencyKey(value);
    } catch (error) {
      caught = error;
    }
    assert.ok(caught instanceof AppError);
    assert.equal(caught.statusCode, 400);
    assert.equal(caught.code, ERROR_CODES.IDEMPOTENCY_KEY_REQUIRED);
  }

  assert.deepEqual(normalizeAdminRequestListQuery({}), {
    page: 1,
    limit: 10,
  });
  assert.deepEqual(
    normalizeAdminRequestListQuery({
      page: "2",
      limit: "100",
      search: "  ECO-2026  ",
      requestStatus: "REQUESTED",
      paymentStatus: "UNPAID",
    }),
    {
      page: 2,
      limit: 100,
      search: "ECO-2026",
      requestStatus: "REQUESTED",
      paymentStatus: "UNPAID",
    },
  );
  for (const query of [
    { page: "0" },
    { page: "abc" },
    { limit: "101" },
    { requestStatus: "UNKNOWN" },
    { paymentStatus: "REFUNDED" },
    { extra: "field" },
  ]) {
    assertValidationError(() => normalizeAdminRequestListQuery(query));
  }
});
