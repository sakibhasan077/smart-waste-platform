import assert from "node:assert/strict";
import test from "node:test";
import AppError from "../../errors/AppError.js";
import { ERROR_CODES } from "./collection-request.constants.js";
import { formatRequestNumber } from "./collection-request.number.js";
import {
  TEST_NOW,
  createFakeRepository,
  createTestServices,
  makeCategory,
  makeCustomer,
  makeImage,
  makeServiceArea,
  makeValidRequestInput,
  seedCatalog,
} from "./collection-request.test-helpers.js";

const assertAppError = async (
  action: Promise<unknown>,
  statusCode: number,
  code?: string,
  messagePattern?: RegExp,
): Promise<AppError> => {
  let caught: unknown;
  try {
    await action;
  } catch (error) {
    caught = error;
  }
  assert.ok(caught instanceof AppError, "expected an AppError");
  assert.equal(caught.statusCode, statusCode);
  if (code) {
    assert.equal(caught.code, code);
  }
  if (messagePattern) {
    assert.match(caught.message, messagePattern);
  }
  return caught;
};

const setup = () => {
  const fake = createFakeRepository();
  const { area, category } = seedCatalog(fake.state);
  const testServices = createTestServices(fake);
  return {
    fake,
    area,
    category,
    services: testServices.services,
    setNow: testServices.setNow,
    advanceMs: testServices.advanceMs,
  };
};

const previewAndCreate = async (
  services: ReturnType<typeof setup>["services"],
  input: Record<string, unknown>,
  options: { idempotencyKey?: string; customer?: ReturnType<typeof makeCustomer> } = {},
) => {
  const customer = options.customer ?? makeCustomer();
  const preview = await services.preview(customer, input);
  const created = await services.createRequest(
    customer,
    { ...input, reviewToken: preview.reviewToken },
    options.idempotencyKey ?? "idempotency-key-1",
  );
  return { preview, created };
};

test("preview calculates exact line subtotals, rounds only the final total, and does not claim images", async () => {
  const { fake, area, services } = setup();
  const category = makeCategory({ pricePerKg: 3.333 });
  fake.state.categories.set(String(category._id), category);
  const image = makeImage();
  fake.state.images.set(String(image._id), image);

  const input = makeValidRequestInput(String(area._id), String(category._id), {
    estimatedWeight: 0.1,
    imageId: String(image._id),
    description: "  Clean paper  ",
  });
  const preview = await services.preview(makeCustomer(), input);

  assert.equal(preview.currency, "BDT");
  assert.equal(preview.estimatedFee, 0.33);
  assert.equal(preview.items[0].lineSubtotal, "0.3333");
  assert.equal(preview.items[0].categoryName, "Paper");
  assert.equal(preview.items[0].pricePerKg, 3.333);
  assert.equal(preview.items[0].description, "Clean paper");
  assert.equal(preview.items[0].imageId, String(image._id));
  assert.equal(preview.items[0].imageUrl, image.url);
  assert.equal(preview.serviceArea._id, String(area._id));
  assert.equal(preview.serviceArea.cityOrDistrict, "Dhaka");
  assert.equal(typeof preview.reviewToken, "string");
  assert.equal(
    preview.reviewExpiresAt,
    new Date(TEST_NOW.getTime() + 30 * 60 * 1000).toISOString(),
  );
  assert.equal(fake.counters.claimImageCalls, 0);
  assert.equal(image.status, "AVAILABLE");
});

test("preview reports missing and inactive service areas and categories", async () => {
  const { fake, area, category, services } = setup();
  const input = makeValidRequestInput(String(area._id), String(category._id));

  fake.state.serviceAreas.clear();
  await assertAppError(
    services.preview(makeCustomer(), input),
    404,
    ERROR_CODES.SERVICE_AREA_NOT_FOUND,
  );

  fake.state.serviceAreas.set(String(area._id), {
    ...area,
    isActive: false,
  });
  await assertAppError(
    services.preview(makeCustomer(), input),
    409,
    ERROR_CODES.SERVICE_AREA_INACTIVE,
  );

  fake.state.serviceAreas.set(String(area._id), area);
  fake.state.categories.clear();
  await assertAppError(
    services.preview(makeCustomer(), input),
    404,
    ERROR_CODES.CATEGORY_NOT_FOUND,
  );

  fake.state.categories.set(String(category._id), {
    ...category,
    isActive: false,
  });
  await assertAppError(
    services.preview(makeCustomer(), input),
    409,
    ERROR_CODES.CATEGORY_INACTIVE,
  );
});

test("preview validates image ownership, availability, and HTTPS URL", async () => {
  const { fake, area, category, services } = setup();
  const input = makeValidRequestInput(String(area._id), String(category._id), {
    imageId: String(makeImage()._id),
  });

  await assertAppError(
    services.preview(makeCustomer(), input),
    400,
    ERROR_CODES.IMAGE_INVALID,
  );

  const foreignImage = makeImage({ ownerId: "another-customer" });
  fake.state.images.set(String(foreignImage._id), foreignImage);
  await assertAppError(
    services.preview(makeCustomer(), input),
    400,
    ERROR_CODES.IMAGE_INVALID,
  );

  const insecureImage = makeImage({ url: "http://example.com/image.png" });
  fake.state.images.set(String(insecureImage._id), insecureImage);
  await assertAppError(
    services.preview(
      makeCustomer(),
      makeValidRequestInput(String(area._id), String(category._id), {
        imageId: String(insecureImage._id),
      }),
    ),
    400,
    ERROR_CODES.IMAGE_INVALID,
  );

  const claimedImage = makeImage({
    status: "CLAIMED",
    requestId: makeImage()._id,
  });
  fake.state.images.set(String(claimedImage._id), claimedImage);
  await assertAppError(
    services.preview(
      makeCustomer(),
      makeValidRequestInput(String(area._id), String(category._id), {
        imageId: String(claimedImage._id),
      }),
    ),
    409,
    ERROR_CODES.IMAGE_UNAVAILABLE,
  );
});

test("request creation saves server pricing, verified customer snapshot, and initial statuses", async () => {
  const { fake, area, category, services } = setup();
  const customer = makeCustomer({
    name: "  Verified Customer  ",
    email: "  verified@example.com ",
    phoneNumber: " 01912345678 ",
  });
  const input = makeValidRequestInput(String(area._id), String(category._id), {
    estimatedWeight: 2,
    description: "Paper bundle",
    additionalInstructions: "Use the side gate",
  });
  const { preview, created } = await previewAndCreate(services, input, {
    customer,
    idempotencyKey: "submit-key-1",
  });

  assert.equal(created.replayed, false);
  assert.equal(created.request.requestNumber, "ECO-20261230-0001");
  assert.equal(created.request.customerId, customer.id);
  assert.deepEqual(created.request.customerSnapshot, {
    name: "Verified Customer",
    email: "verified@example.com",
    phoneNumber: "01912345678",
  });
  assert.equal(created.request.serviceAreaId, String(area._id));
  assert.deepEqual(created.request.serviceAreaSnapshot, {
    name: "Dhanmondi",
    cityOrDistrict: "Dhaka",
  });
  assert.equal(created.request.requestStatus, "REQUESTED");
  assert.equal(created.request.paymentStatus, "UNPAID");
  assert.equal(created.request.estimatedFee, 21);
  assert.equal(created.request.currency, "BDT");
  assert.equal(created.request.items[0].lineSubtotal, "21");
  assert.equal(created.request.items[0].categoryName, "Paper");
  assert.equal(created.request.items[0].pricePerKg, 10.5);
  assert.equal(created.request.preferredTimeSlot, "MORNING");
  assert.equal(created.request.additionalInstructions, "Use the side gate");
  assert.equal(preview.estimatedFee, 21);

  const storedRequests = [...fake.state.requests.values()];
  assert.equal(storedRequests.length, 1);
  const storedSubmission = fake.state.submissions.get(
    `${customer.id}::submit-key-1`,
  );
  assert.ok(storedSubmission);
  assert.equal(storedSubmission.status, "COMPLETED");
  assert.equal(String(storedSubmission.completedRequestId), storedRequests[0]._id.toString());
  assert.equal(
    storedRequests[0]._id.toString(),
    storedSubmission.attemptRequestId.toString(),
  );
  assert.equal(fake.counters.nextRequestSequenceCalls, 1);
});

test("request creation rejects client identity, price, and status fields before reserving", async () => {
  const { fake, area, category, services } = setup();
  const input = makeValidRequestInput(String(area._id), String(category._id));
  const preview = await services.preview(makeCustomer(), input);

  const tamperedBodies: Array<Record<string, unknown>> = [
    { ...input, reviewToken: preview.reviewToken, customerId: "other-customer" },
    {
      ...input,
      reviewToken: preview.reviewToken,
      customerSnapshot: { name: "Fake", email: "fake@example.com" },
    },
    { ...input, reviewToken: preview.reviewToken, estimatedFee: 1 },
    {
      ...input,
      reviewToken: preview.reviewToken,
      items: [
        {
          categoryId: String(category._id),
          estimatedWeight: 2,
          pricePerKg: 0.01,
        },
      ],
    },
    { ...input, reviewToken: preview.reviewToken, requestStatus: "APPROVED" },
  ];

  for (const body of tamperedBodies) {
    await assertAppError(
      services.createRequest(makeCustomer(), body, "key-tamper"),
      400,
      ERROR_CODES.VALIDATION_ERROR,
    );
  }
  assert.equal(fake.state.submissions.size, 0);
  assert.equal(fake.state.requests.size, 0);
  assert.equal(fake.counters.nextRequestSequenceCalls, 0);
});

test("request creation requires verified customer name and email", async () => {
  const { fake, area, category, services } = setup();
  const input = makeValidRequestInput(String(area._id), String(category._id));
  const customer = makeCustomer({ email: undefined });
  const preview = await services.preview(customer, input);

  await assertAppError(
    services.createRequest(
      customer,
      { ...input, reviewToken: preview.reviewToken },
      "missing-profile-key",
    ),
    403,
    ERROR_CODES.CUSTOMER_PROFILE_INCOMPLETE,
  );
  assert.equal(fake.state.submissions.size, 0);
  assert.equal(fake.state.requests.size, 0);
});

test("malformed, tampered, or foreign-customer review tokens fail with 400 REVIEW_TOKEN_INVALID and no writes", async () => {
  const { fake, area, category, services } = setup();
  const image = makeImage();
  fake.state.images.set(String(image._id), image);
  const input = makeValidRequestInput(String(area._id), String(category._id), {
    imageId: String(image._id),
  });
  const preview = await services.preview(makeCustomer(), input);
  const [payloadPart, signaturePart] = preview.reviewToken.split(".");

  const invalidTokens = [
    undefined,
    "invalid",
    `${payloadPart}.${signaturePart.slice(0, -1)}A`,
    preview.reviewToken,
  ];
  for (let index = 0; index < invalidTokens.length; index += 1) {
    const customer =
      index === invalidTokens.length - 1
        ? makeCustomer({ id: "different-customer" })
        : makeCustomer();
    const token =
      index === invalidTokens.length - 1
        ? preview.reviewToken
        : invalidTokens[index];
    await assertAppError(
      services.createRequest(
        customer,
        { ...input, reviewToken: token },
        `invalid-token-key-${index}`,
      ),
      400,
      ERROR_CODES.REVIEW_TOKEN_INVALID,
    );
  }

  assert.equal(fake.counters.claimImageCalls, 0);
  assert.equal(fake.counters.nextRequestSequenceCalls, 0);
  assert.equal(fake.counters.createRequestCalls, 0);
  assert.equal(fake.state.requests.size, 0);
  assert.equal(fake.state.submissions.size, 0);
  assert.equal(image.status, "AVAILABLE");
});

test("expired review tokens fail with 409 REVIEW_EXPIRED and no writes", async () => {
  const { fake, area, category, services, advanceMs } = setup();
  const input = makeValidRequestInput(String(area._id), String(category._id));
  const preview = await services.preview(makeCustomer(), input);
  advanceMs(30 * 60 * 1000);

  await assertAppError(
    services.createRequest(
      makeCustomer(),
      { ...input, reviewToken: preview.reviewToken },
      "expired-key",
    ),
    409,
    ERROR_CODES.REVIEW_EXPIRED,
  );
  assert.equal(fake.counters.nextRequestSequenceCalls, 0);
  assert.equal(fake.counters.createRequestCalls, 0);
  assert.equal(fake.state.requests.size, 0);
  assert.equal(fake.state.submissions.size, 0);
});

test("changed price, category name, service area snapshot, or submitted intent fails with 409 REVIEW_STALE and no writes", async () => {
  const { fake, area, category, services } = setup();
  const image = makeImage();
  fake.state.images.set(String(image._id), image);
  const baseInput = makeValidRequestInput(String(area._id), String(category._id), {
    imageId: String(image._id),
  });

  // Price changed after preview.
  const pricePreview = await services.preview(makeCustomer(), baseInput);
  const storedCategory = fake.state.categories.get(String(category._id));
  assert.ok(storedCategory);
  storedCategory.pricePerKg = 12;
  await assertAppError(
    services.createRequest(
      makeCustomer(),
      { ...baseInput, reviewToken: pricePreview.reviewToken },
      "stale-price-key",
    ),
    409,
    ERROR_CODES.REVIEW_STALE,
  );
  storedCategory.pricePerKg = 10.5;

  // Category name changed after preview.
  const namePreview = await services.preview(makeCustomer(), baseInput);
  storedCategory.name = "Mixed Paper";
  await assertAppError(
    services.createRequest(
      makeCustomer(),
      { ...baseInput, reviewToken: namePreview.reviewToken },
      "stale-name-key",
    ),
    409,
    ERROR_CODES.REVIEW_STALE,
  );
  storedCategory.name = "Paper";

  // Service area city changed after preview.
  const areaPreview = await services.preview(makeCustomer(), baseInput);
  const storedArea = fake.state.serviceAreas.get(String(area._id));
  assert.ok(storedArea);
  storedArea.cityOrDistrict = "Chattogram";
  await assertAppError(
    services.createRequest(
      makeCustomer(),
      { ...baseInput, reviewToken: areaPreview.reviewToken },
      "stale-area-key",
    ),
    409,
    ERROR_CODES.REVIEW_STALE,
  );
  storedArea.cityOrDistrict = "Dhaka";

  // Submitted intent differs from reviewed intent.
  const intentPreview = await services.preview(makeCustomer(), baseInput);
  await assertAppError(
    services.createRequest(
      makeCustomer(),
      {
        ...baseInput,
        pickupAddress: "Different address",
        reviewToken: intentPreview.reviewToken,
      },
      "stale-intent-key",
    ),
    409,
    ERROR_CODES.REVIEW_STALE,
  );

  // Image URL changed since review.
  const imagePreview = await services.preview(makeCustomer(), baseInput);
  const storedImage = fake.state.images.get(String(image._id));
  assert.ok(storedImage);
  storedImage.url = "https://i.ibb.co/example/changed.png";
  await assertAppError(
    services.createRequest(
      makeCustomer(),
      { ...baseInput, reviewToken: imagePreview.reviewToken },
      "stale-image-key",
    ),
    409,
    ERROR_CODES.REVIEW_STALE,
  );

  assert.equal(fake.counters.claimImageCalls, 0);
  assert.equal(fake.counters.nextRequestSequenceCalls, 0);
  assert.equal(fake.counters.createRequestCalls, 0);
  assert.equal(fake.state.requests.size, 0);
  assert.equal(fake.state.submissions.size, 0);
});

test("missing or inactive live catalog entries are reported per approved status mapping", async () => {
  const { fake, area, category, services } = setup();
  const input = makeValidRequestInput(String(area._id), String(category._id));

  const previewForInactiveCategory = await services.preview(makeCustomer(), input);
  const storedCategory = fake.state.categories.get(String(category._id));
  assert.ok(storedCategory);
  storedCategory.isActive = false;
  await assertAppError(
    services.createRequest(
      makeCustomer(),
      { ...input, reviewToken: previewForInactiveCategory.reviewToken },
      "inactive-category-key",
    ),
    409,
    ERROR_CODES.CATEGORY_INACTIVE,
  );
  storedCategory.isActive = true;

  const previewForInactiveArea = await services.preview(makeCustomer(), input);
  const storedArea = fake.state.serviceAreas.get(String(area._id));
  assert.ok(storedArea);
  storedArea.isActive = false;
  await assertAppError(
    services.createRequest(
      makeCustomer(),
      { ...input, reviewToken: previewForInactiveArea.reviewToken },
      "inactive-area-key",
    ),
    409,
    ERROR_CODES.SERVICE_AREA_INACTIVE,
  );
  storedArea.isActive = true;

  const previewForMissingCategory = await services.preview(makeCustomer(), input);
  fake.state.categories.delete(String(category._id));
  await assertAppError(
    services.createRequest(
      makeCustomer(),
      { ...input, reviewToken: previewForMissingCategory.reviewToken },
      "missing-category-key",
    ),
    404,
    ERROR_CODES.CATEGORY_NOT_FOUND,
  );
  fake.state.categories.set(String(category._id), storedCategory);

  const previewForMissingArea = await services.preview(makeCustomer(), input);
  fake.state.serviceAreas.delete(String(area._id));
  await assertAppError(
    services.createRequest(
      makeCustomer(),
      { ...input, reviewToken: previewForMissingArea.reviewToken },
      "missing-area-key",
    ),
    404,
    ERROR_CODES.SERVICE_AREA_NOT_FOUND,
  );

  assert.equal(fake.counters.nextRequestSequenceCalls, 0);
  assert.equal(fake.state.requests.size, 0);
});

test("image ownership and claiming are enforced during request creation", async () => {
  const { fake, area, category, services } = setup();
  const image = makeImage();
  fake.state.images.set(String(image._id), image);
  const input = makeValidRequestInput(String(area._id), String(category._id), {
    imageId: String(image._id),
  });

  const { created } = await previewAndCreate(services, input);
  assert.equal(created.request.items[0].imageId, String(image._id));
  assert.equal(created.request.items[0].imageUrl, image.url);
  assert.equal(image.status, "CLAIMED");
  assert.equal(image.requestId?.toString(), created.request._id);
  assert.equal(fake.counters.claimImageCalls, 1);

  // A foreign customer cannot claim the uploaded image.
  const foreignInput = makeValidRequestInput(
    String(area._id),
    String(category._id),
    { imageId: String(image._id) },
  );
  const foreignCustomer = makeCustomer({ id: "other-customer" });
  await assertAppError(
    services.preview(foreignCustomer, foreignInput),
    400,
    ERROR_CODES.IMAGE_INVALID,
  );

  // An image claimed between preview and submission cannot be claimed again.
  const secondImage = makeImage({ _id: makeImage()._id, url: "https://i.ibb.co/example/second.png" });
  fake.state.images.set(String(secondImage._id), secondImage);
  const secondInput = makeValidRequestInput(String(area._id), String(category._id), {
    imageId: String(secondImage._id),
  });
  const preview = await services.preview(makeCustomer(), secondInput);
  const sequenceCallsBefore = fake.counters.nextRequestSequenceCalls;
  secondImage.status = "CLAIMED";
  secondImage.requestId = makeImage()._id;
  await assertAppError(
    services.createRequest(
      makeCustomer(),
      { ...secondInput, reviewToken: preview.reviewToken },
      "claimed-image-key",
    ),
    409,
    ERROR_CODES.IMAGE_UNAVAILABLE,
  );
  assert.equal(fake.counters.nextRequestSequenceCalls, sequenceCallsBefore);
});

test("duplicate submission replays the completed request and conflicting intent returns 409", async () => {
  const { fake, area, category, services } = setup();
  const input = makeValidRequestInput(String(area._id), String(category._id));
  const { created } = await previewAndCreate(services, input, {
    idempotencyKey: "replay-key",
  });

  const replay = await services.createRequest(
    makeCustomer(),
    { ...input, reviewToken: "token-is-ignored-on-completed-replay" },
    "replay-key",
  );
  assert.equal(replay.replayed, true);
  assert.equal(replay.request._id, created.request._id);
  assert.equal(replay.request.requestNumber, created.request.requestNumber);
  assert.equal(fake.state.requests.size, 1);
  assert.equal(fake.counters.nextRequestSequenceCalls, 1);
  assert.equal(fake.counters.createRequestCalls, 1);

  const conflictingBody = makeValidRequestInput(
    String(area._id),
    String(category._id),
    { pickupAddress: "A different pickup address" },
  );
  await assertAppError(
    services.createRequest(
      makeCustomer(),
      { ...conflictingBody, reviewToken: "whatever" },
      "replay-key",
    ),
    409,
    ERROR_CODES.IDEMPOTENCY_CONFLICT,
  );
  assert.equal(fake.state.requests.size, 1);
});

test("request number collisions retry with the next daily sequence", async () => {
  const { fake, area, category, services } = setup();
  fake.hooks.requestNumberCollisions = new Set(["ECO-20261230-0001"]);
  const input = makeValidRequestInput(String(area._id), String(category._id));

  const { created } = await previewAndCreate(services, input, {
    idempotencyKey: "collision-key",
  });
  assert.equal(created.request.requestNumber, "ECO-20261230-0002");
  assert.equal(fake.counters.nextRequestSequenceCalls, 2);
  assert.equal(fake.counters.createRequestCalls, 2);
  assert.equal(fake.counters.claimInsertOwnershipCalls, 2);
  assert.equal(fake.state.counters.get("20261230"), 2);
  const stored = fake.state.submissions.get("customer-1::collision-key");
  assert.ok(stored);
  assert.equal(stored.status, "COMPLETED");
  assert.equal(stored.commitToken, stored.lockToken);
});

test("request number format keeps additional digits above 9999", () => {
  assert.equal(formatRequestNumber("2026-12-30", 1), "ECO-20261230-0001");
  assert.equal(formatRequestNumber("2026-12-30", 9999), "ECO-20261230-9999");
  assert.equal(formatRequestNumber("2026-12-30", 10000), "ECO-20261230-10000");
  assert.equal(formatRequestNumber("2026-12-30", 123456), "ECO-20261230-123456");
});

test("preview and created requests preserve each approved time slot", async () => {
  const { area, category, services } = setup();
  for (const preferredTimeSlot of ["MORNING", "AFTERNOON", "EVENING"] as const) {
    const input = makeValidRequestInput(String(area._id), String(category._id), {
      preferredTimeSlot,
    });
    const preview = await services.preview(makeCustomer(), input);
    assert.equal(preview.preferredTimeSlot, preferredTimeSlot);
    const created = await services.createRequest(
      makeCustomer(),
      { ...input, reviewToken: preview.reviewToken },
      `slot-key-${preferredTimeSlot}`,
    );
    assert.equal(created.request.preferredTimeSlot, preferredTimeSlot);
  }
});
