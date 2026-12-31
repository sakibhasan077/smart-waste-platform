import assert from "node:assert/strict";
import test from "node:test";
import { Types } from "mongoose";
import AppError from "../../errors/AppError.js";
import { ERROR_CODES } from "./collection-request.constants.js";
import {
  TEST_NOW,
  createFakeRepository,
  createTestServices,
  makeCustomer,
  makeValidRequestInput,
  seedCatalog,
} from "./collection-request.test-helpers.js";

const assertAppError = async (
  action: Promise<unknown>,
  statusCode: number,
  code?: string,
): Promise<AppError> => {
  await assert.rejects(action, (error: unknown) => {
    assert.ok(error instanceof AppError);
    assert.equal(error.statusCode, statusCode);
    if (code) assert.equal(error.code, code);
    return true;
  });
  return new AppError(statusCode, "asserted");
};

const setup = async () => {
  const fake = createFakeRepository();
  const { area, category } = seedCatalog(fake.state);
  const { services } = createTestServices(fake);
  const input = makeValidRequestInput(String(area._id), String(category._id));

  const createFor = async (
    customer: ReturnType<typeof makeCustomer>,
    key: string,
  ) => {
    const preview = await services.preview(customer, input);
    return services.createRequest(
      customer,
      { ...input, reviewToken: preview.reviewToken },
      key,
    );
  };

  const c1r1 = await createFor(makeCustomer({ id: "customer-1", name: "Rahim" }), "k-1");
  const c1r2 = await createFor(makeCustomer({ id: "customer-1", name: "Rahim" }), "k-2");
  const c2r1 = await createFor(
    makeCustomer({ id: "customer-2", name: "Karim", email: "karim@example.com" }),
    "k-3",
  );

  const stamp = (id: string, ms: number) => {
    const record = fake.state.requests.get(id);
    if (!record) throw new Error("missing request");
    record.createdAt = new Date(TEST_NOW.getTime() + ms);
    record.updatedAt = new Date(TEST_NOW.getTime() + ms);
  };
  stamp(c1r1.request._id, 1000);
  stamp(c2r1.request._id, 2000);
  stamp(c1r2.request._id, 3000);

  return { fake, services, c1r1, c1r2, c2r1 };
};

test("customer list returns only own requests, newest first, with pagination metadata", async () => {
  const { services, c1r1, c1r2 } = await setup();
  const result = await services.listCustomerRequests("customer-1", {});
  assert.deepEqual(result.pagination, { page: 1, limit: 10, total: 2, totalPages: 1 });
  assert.deepEqual(result.requests.map((r) => r._id), [c1r2.request._id, c1r1.request._id]);
  for (const request of result.requests) {
    assert.equal("customerId" in request, false);
    assert.equal("operatorId" in request, false);
    assert.equal("assignmentHistory" in request, false);
    assert.equal("notificationOutbox" in request, false);
    assert.equal("idempotencyKey" in request, false);
  }

  const page2 = await services.listCustomerRequests("customer-1", { page: "2", limit: "1" });
  assert.deepEqual(page2.pagination, { page: 2, limit: 1, total: 2, totalPages: 2 });
  assert.deepEqual(page2.requests.map((r) => r._id), [c1r1.request._id]);
});

test("customer list supports request-number search and valid status filtering", async () => {
  const { services, c1r2 } = await setup();
  const search = await services.listCustomerRequests("customer-1", {
    search: c1r2.request.requestNumber.slice(-4),
  });
  assert.deepEqual(search.requests.map((r) => r._id), [c1r2.request._id]);

  const none = await services.listCustomerRequests("customer-1", { requestStatus: "CANCELLED" });
  assert.deepEqual(none.requests, []);
  assert.deepEqual(none.pagination, { page: 1, limit: 10, total: 0, totalPages: 0 });
});

test("customer list rejects invalid query parameters", async () => {
  const { services } = await setup();
  await assertAppError(services.listCustomerRequests("customer-1", { page: "0" }), 400, ERROR_CODES.VALIDATION_ERROR);
  await assertAppError(services.listCustomerRequests("customer-1", { limit: "101" }), 400, ERROR_CODES.VALIDATION_ERROR);
  await assertAppError(services.listCustomerRequests("customer-1", { requestStatus: "BAD" }), 400, ERROR_CODES.VALIDATION_ERROR);
  await assertAppError(services.listCustomerRequests("customer-1", { unknown: "x" }), 400, ERROR_CODES.VALIDATION_ERROR);
  await assertAppError(services.listCustomerRequests("customer-1", { search: 123 as never }), 400, ERROR_CODES.VALIDATION_ERROR);
});

test("customer detail returns own request and hides internal fields", async () => {
  const { services, c1r1, fake } = await setup();
  const record = fake.state.requests.get(c1r1.request._id);
  assert.ok(record);
  record.notificationOutbox = [
    { eventKey: "evt-1", recipientId: "customer-1", type: "REQUEST_APPROVED", title: "t", message: "m", createdAt: TEST_NOW },
  ];
  record.assignmentHistory = [{ action: "ASSIGNED", previousOperatorId: null, operatorId: "op-1", changedBy: "admin-1", reason: null, createdAt: TEST_NOW }];
  record.operatorId = "op-1";

  const detail = await services.getCustomerRequest("customer-1", c1r1.request._id);
  assert.equal(detail._id, c1r1.request._id);
  assert.equal(detail.requestNumber, c1r1.request.requestNumber);
  assert.equal(detail.requestStatus, "REQUESTED");
  assert.equal(detail.paymentStatus, "UNPAID");
  assert.equal(detail.collectionStartedAt, null);
  assert.deepEqual(detail.rejection, null);
  assert.equal(detail.items.length, 1);
  assert.equal("notificationOutbox" in detail, false);
  assert.equal("idempotencyKey" in detail, false);
  assert.equal("assignmentHistory" in detail, false);
  assert.equal("operatorId" in detail, false);
  assert.equal("customerId" in detail, false);
  assert.equal("customerSnapshot" in detail, false);
});

test("customer detail returns 404 for another customer's request and invalid/missing ids", async () => {
  const { services, c2r1 } = await setup();
  await assertAppError(services.getCustomerRequest("customer-1", c2r1.request._id), 404, ERROR_CODES.REQUEST_NOT_FOUND);
  await assertAppError(services.getCustomerRequest("customer-1", "not-an-object-id"), 400, ERROR_CODES.VALIDATION_ERROR);
  await assertAppError(services.getCustomerRequest("customer-1", new Types.ObjectId().toString()), 404, ERROR_CODES.REQUEST_NOT_FOUND);
});

test("operator list returns only current assigned requests, newest first, with pagination", async () => {
  const { services, fake, c1r1, c1r2, c2r1 } = await setup();
  const r1 = fake.state.requests.get(c1r1.request._id);
  const r2 = fake.state.requests.get(c1r2.request._id);
  const r3 = fake.state.requests.get(c2r1.request._id);
  assert.ok(r1 && r2 && r3);
  r1.operatorId = "operator-1";
  r1.requestStatus = "APPROVED";
  r2.operatorId = "operator-2";
  r2.requestStatus = "APPROVED";
  r3.operatorId = "operator-1";
  r3.requestStatus = "SCHEDULED";

  const result = await services.listOperatorAssignments("operator-1", {});
  assert.deepEqual(result.pagination, { page: 1, limit: 10, total: 2, totalPages: 1 });
  assert.deepEqual(result.requests.map((r) => r._id), [c2r1.request._id, c1r1.request._id]);
  for (const request of result.requests) {
    assert.equal("assignmentHistory" in request, false);
    assert.equal("notificationOutbox" in request, false);
    assert.equal("idempotencyKey" in request, false);
  }

  const page2 = await services.listOperatorAssignments("operator-1", { page: "2", limit: "1" });
  assert.deepEqual(page2.requests.map((r) => r._id), [c1r1.request._id]);
});

test("operator list supports request-number search and valid status filtering and rejects invalid query", async () => {
  const { services, fake, c1r1, c2r1 } = await setup();
  const r1 = fake.state.requests.get(c1r1.request._id);
  const r3 = fake.state.requests.get(c2r1.request._id);
  assert.ok(r1 && r3);
  r1.operatorId = "operator-1";
  r1.requestStatus = "APPROVED";
  r3.operatorId = "operator-1";
  r3.requestStatus = "SCHEDULED";

  const search = await services.listOperatorAssignments("operator-1", { search: c2r1.request.requestNumber.slice(-4) });
  assert.deepEqual(search.requests.map((r) => r._id), [c2r1.request._id]);
  const filtered = await services.listOperatorAssignments("operator-1", { requestStatus: "SCHEDULED" });
  assert.deepEqual(filtered.requests.map((r) => r._id), [c2r1.request._id]);

  await assertAppError(services.listOperatorAssignments("operator-1", { requestStatus: "NOPE" }), 400, ERROR_CODES.VALIDATION_ERROR);
  await assertAppError(services.listOperatorAssignments("operator-1", { limit: "999" }), 400, ERROR_CODES.VALIDATION_ERROR);
  await assertAppError(services.listOperatorAssignments("operator-1", { extra: "x" }), 400, ERROR_CODES.VALIDATION_ERROR);
});

test("operator detail returns current assigned request and hides internal fields", async () => {
  const { services, fake, c1r1 } = await setup();
  const record = fake.state.requests.get(c1r1.request._id);
  assert.ok(record);
  record.operatorId = "operator-1";
  record.requestStatus = "SCHEDULED";
  record.collectionStartedAt = null;
  record.notificationOutbox = [{ eventKey: "evt-2", recipientId: "operator-1", type: "REQUEST_ASSIGNED", title: "t", message: "m", createdAt: TEST_NOW }];

  const detail = await services.getOperatorAssignment("operator-1", c1r1.request._id);
  assert.equal(detail._id, c1r1.request._id);
  assert.equal(detail.requestStatus, "SCHEDULED");
  assert.equal(detail.customerSnapshot.name, "Rahim");
  assert.equal("assignmentHistory" in detail, false);
  assert.equal("notificationOutbox" in detail, false);
  assert.equal("idempotencyKey" in detail, false);
  assert.equal("operatorId" in detail, false);
});

test("operator detail denies unassigned, other operator, reassigned previous operator, and invalid ids", async () => {
  const { services, fake, c1r1 } = await setup();
  const record = fake.state.requests.get(c1r1.request._id);
  assert.ok(record);

  record.operatorId = null;
  await assertAppError(services.getOperatorAssignment("operator-1", c1r1.request._id), 404, ERROR_CODES.REQUEST_NOT_FOUND);

  record.operatorId = "operator-2";
  await assertAppError(services.getOperatorAssignment("operator-1", c1r1.request._id), 404, ERROR_CODES.REQUEST_NOT_FOUND);

  record.operatorId = "operator-2";
  record.assignmentHistory = [
    { action: "ASSIGNED", previousOperatorId: null, operatorId: "operator-1", changedBy: "admin-1", reason: null, createdAt: TEST_NOW },
    { action: "REASSIGNED", previousOperatorId: "operator-1", operatorId: "operator-2", changedBy: "admin-1", reason: "load balance", createdAt: TEST_NOW },
  ];
  await assertAppError(services.getOperatorAssignment("operator-1", c1r1.request._id), 404, ERROR_CODES.REQUEST_NOT_FOUND);
  const ok = await services.getOperatorAssignment("operator-2", c1r1.request._id);
  assert.equal(ok._id, c1r1.request._id);

  await assertAppError(services.getOperatorAssignment("operator-2", "bad-id"), 400, ERROR_CODES.VALIDATION_ERROR);
  await assertAppError(services.getOperatorAssignment("operator-2", new Types.ObjectId().toString()), 404, ERROR_CODES.REQUEST_NOT_FOUND);
});
