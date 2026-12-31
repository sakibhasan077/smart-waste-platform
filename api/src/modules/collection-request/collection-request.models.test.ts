import assert from "node:assert/strict";
import test from "node:test";
import CollectionRequestModel from "./collection-request.model.js";
import RequestCounterModel from "./request-counter.model.js";
import RequestSubmissionModel from "./request-submission.model.js";
import WasteImageModel from "./waste-image.model.js";
import NotificationModel from "../notification/notification.model.js";

const hasIndex = (
  model: { schema: { indexes: () => [Record<string, unknown>, Record<string, unknown>][] } },
  fields: Record<string, unknown>,
  options: Record<string, unknown> = {},
): boolean => {
  const expectedFields = JSON.stringify(fields);
  return model.schema.indexes().some(([indexFields, indexOptions]) => {
    if (JSON.stringify(indexFields) !== expectedFields) {
      return false;
    }
    return Object.entries(options).every(
      ([key, value]) => indexOptions[key] === value,
    );
  });
};

const makeValidRequestDocument = (overrides: Record<string, unknown> = {}) => ({
  requestNumber: "ECO-20261230-0001",
  customerId: "customer-1",
  customerSnapshot: {
    name: "Rahim Uddin",
    email: "rahim@example.com",
    phoneNumber: "01712345678",
  },
  serviceAreaId: "0000000000000000000000a1",
  serviceAreaSnapshot: { name: "Dhanmondi", cityOrDistrict: "Dhaka" },
  items: [
    {
      categoryId: "0000000000000000000000c1",
      categoryName: "Paper",
      pricePerKg: 10.5,
      estimatedWeight: 2,
      lineSubtotal: "21",
    },
  ],
  pickupAddress: "House 12, Road 5, Dhanmondi",
  preferredPickupDate: "2026-12-31",
  preferredTimeSlot: "MORNING",
  requestStatus: "REQUESTED",
  paymentStatus: "UNPAID",
  estimatedFee: 21,
  currency: "BDT",
  idempotencyKey: "key-1",
  ...overrides,
});

test("collection request model defines required unique and lookup indexes", () => {
  assert.equal(
    hasIndex(
      CollectionRequestModel,
      { requestNumber: 1 },
      { unique: true, name: "unique_request_number" },
    ),
    true,
  );
  assert.equal(
    hasIndex(
      CollectionRequestModel,
      { customerId: 1, idempotencyKey: 1 },
      { unique: true, name: "unique_customer_idempotency" },
    ),
    true,
  );
  assert.equal(
    hasIndex(
      CollectionRequestModel,
      { requestStatus: 1, paymentStatus: 1, createdAt: -1 },
    ),
    true,
  );
  assert.equal(
    hasIndex(CollectionRequestModel, { createdAt: -1, _id: -1 }),
    true,
  );
  assert.equal(
    hasIndex(CollectionRequestModel, { operatorId: 1, requestStatus: 1 }),
    true,
  );
  assert.equal(
    hasIndex(
      NotificationModel,
      { recipientId: 1, eventKey: 1 },
      { unique: true, name: "unique_notification_event_per_recipient" },
    ),
    true,
  );

  assert.equal(
    hasIndex(
      RequestSubmissionModel,
      { customerId: 1, idempotencyKey: 1 },
      { unique: true, name: "unique_submission_customer_idempotency" },
    ),
    true,
  );
  assert.equal(
    hasIndex(RequestSubmissionModel, { attemptRequestId: 1 }),
    true,
  );
  assert.equal(
    hasIndex(WasteImageModel, { ownerId: 1, status: 1 }),
    true,
  );
  assert.equal(
    hasIndex(WasteImageModel, { requestId: 1, status: 1 }),
    true,
  );

  assert.equal(RequestCounterModel.schema.path("_id").instance, "String");
  assert.equal(RequestCounterModel.schema.path("sequence").instance, "Number");
  assert.equal(CollectionRequestModel.collection.collectionName, "collectionRequests");
  assert.equal(RequestSubmissionModel.collection.collectionName, "requestSubmissions");
  assert.equal(WasteImageModel.collection.collectionName, "wasteImages");
  assert.equal(RequestCounterModel.collection.collectionName, "requestCounters");
});

test("collection request schema validates statuses, snapshots, limits, and formats", () => {
  assert.equal(new CollectionRequestModel(makeValidRequestDocument()).validateSync(), undefined);
  const defaults = new CollectionRequestModel(makeValidRequestDocument());
  assert.equal(defaults.operatorId, null);
  assert.deepEqual(defaults.assignmentHistory, []);
  assert.equal(defaults.rejection, null);
  assert.equal(defaults.collectionStartedAt, null);

  const invalidCases: Record<string, unknown>[] = [
    { requestNumber: "BAD-1" },
    { requestStatus: "BOGUS" },
    { paymentStatus: "REFUNDED" },
    { currency: "USD" },
    { preferredTimeSlot: "NIGHT" },
    { preferredPickupDate: "31-12-2026" },
    { estimatedFee: -1 },
    {
      customerSnapshot: { name: "Rahim" },
    },
    {
      pickupAddress: "A".repeat(501),
    },
    {
      additionalInstructions: "I".repeat(1001),
    },
    {
      items: [],
    },
    {
      items: [
        {
          categoryId: "0000000000000000000000c1",
          categoryName: "Paper",
          pricePerKg: 10.5,
          estimatedWeight: 0.01,
          lineSubtotal: "0.105",
        },
      ],
    },
    {
      assignmentHistory: [
        {
          action: "REMOVED",
          changedBy: "admin-1",
          createdAt: new Date(),
        },
      ],
    },
    {
      assignmentHistory: [
        {
          action: "REASSIGNED",
          previousOperatorId: "operator-1",
          operatorId: "operator-2",
          changedBy: "admin-1",
          reason: "R".repeat(501),
          createdAt: new Date(),
        },
      ],
    },
    {
      rejection: {
        reason: "R".repeat(501),
        rejectedBy: "admin-1",
        rejectedAt: new Date(),
      },
    },
    {
      items: [
        {
          categoryId: "0000000000000000000000c1",
          categoryName: "Paper",
          pricePerKg: 10.5,
          estimatedWeight: 2,
          lineSubtotal: "21",
          description: "D".repeat(501),
        },
      ],
    },
    {
      items: Array.from({ length: 11 }, () => ({
        categoryId: "0000000000000000000000c1",
        categoryName: "Paper",
        pricePerKg: 10.5,
        estimatedWeight: 2,
        lineSubtotal: "21",
      })),
    },
    {
      items: [
        {
          categoryId: "0000000000000000000000c1",
          categoryName: "Paper",
          pricePerKg: 10.5,
          estimatedWeight: 2,
          lineSubtotal: "21",
          imageUrl: "http://example.com/image.png",
        },
      ],
    },
  ];

  for (const overrides of invalidCases) {
    const errors = new CollectionRequestModel(
      makeValidRequestDocument(overrides),
    ).validateSync();
    assert.ok(errors, `expected validation error for ${JSON.stringify(overrides)}`);
  }
});

test("waste image, submission, and counter schemas enforce enums, URLs, and values", () => {
  const validImage = {
    ownerId: "customer-1",
    url: "https://i.ibb.co/example/image.png",
    mimeType: "image/png",
    sizeBytes: 1234,
    status: "AVAILABLE",
  };
  assert.equal(new WasteImageModel(validImage).validateSync(), undefined);
  assert.ok(
    new WasteImageModel({ ...validImage, url: "http://example.com/a.png" }).validateSync(),
  );
  assert.ok(
    new WasteImageModel({ ...validImage, mimeType: "image/gif" }).validateSync(),
  );
  assert.ok(
    new WasteImageModel({ ...validImage, status: "DELETED" }).validateSync(),
  );
  assert.ok(
    new WasteImageModel({ ...validImage, sizeBytes: 0 }).validateSync(),
  );

  const validSubmission = {
    customerId: "customer-1",
    idempotencyKey: "key-1",
    fingerprint: "fingerprint",
    status: "PROCESSING",
    lockToken: "lock-1",
    attemptRequestId: "0000000000000000000000d1",
    lockedAt: new Date(),
    leaseExpiresAt: new Date(Date.now() + 1000),
  };
  assert.equal(new RequestSubmissionModel(validSubmission).validateSync(), undefined);
  assert.ok(
    new RequestSubmissionModel({ ...validSubmission, lockToken: "" }).validateSync(),
  );
  assert.ok(
    new RequestSubmissionModel({ ...validSubmission, status: "WAITING" }).validateSync(),
  );
  assert.ok(
    new RequestSubmissionModel({ ...validSubmission, attemptRequestId: undefined }).validateSync(),
  );

  assert.equal(
    new RequestCounterModel({ _id: "20261230", sequence: 1 }).validateSync(),
    undefined,
  );
  assert.ok(
    new RequestCounterModel({ _id: "20261230", sequence: -1 }).validateSync(),
  );
  assert.ok(
    new RequestCounterModel({ sequence: 1 }).validateSync(),
  );
});
