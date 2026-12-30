import assert from "node:assert/strict";
import test from "node:test";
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
  return caught;
};

const setupAdmin = async () => {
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

  const first = await createFor(
    makeCustomer({ name: "Rahim Uddin" }),
    "admin-key-1",
  );
  const second = await createFor(
    makeCustomer({
      id: "customer-2",
      name: "Karim Ahmed",
      email: "karim@example.com",
      phoneNumber: undefined,
    }),
    "admin-key-2",
  );
  const third = await createFor(
    makeCustomer({
      id: "customer-3",
      name: "Sadia Islam",
      email: "sadia@example.com",
    }),
    "admin-key-3",
  );

  // Give deterministic timestamps for ordering assertions.
  const stored = [...fake.state.requests.values()];
  const timestampById = new Map<string, Date>([
    [first.request._id, new Date(TEST_NOW.getTime() + 3000)],
    [second.request._id, new Date(TEST_NOW.getTime() + 2000)],
    [third.request._id, new Date(TEST_NOW.getTime() + 1000)],
  ]);
  for (const request of stored) {
    const timestamp = timestampById.get(String(request._id));
    if (timestamp) {
      request.createdAt = timestamp;
      request.updatedAt = timestamp;
    }
  }

  return { fake, services, requests: [first, second, third] };
};

test("admin request list paginates, searches, and filters read-only records", async () => {
  const { services, requests } = await setupAdmin();

  const all = await services.listAdminRequests({});
  assert.deepEqual(all.pagination, {
    page: 1,
    limit: 10,
    total: 3,
    totalPages: 1,
  });
  assert.equal(all.requests.length, 3);
  assert.equal(all.requests[0].requestNumber, requests[0].request.requestNumber);
  assert.equal(all.requests[0].requestStatus, "REQUESTED");
  assert.equal(all.requests[0].paymentStatus, "UNPAID");
  assert.equal(all.requests[0].estimatedFee, 21);
  assert.equal(all.requests[0].currency, "BDT");
  assert.equal(all.requests[0].itemCount, 1);
  assert.equal("pickupAddress" in all.requests[0], false);
  assert.equal("items" in all.requests[0], false);
  assert.equal("idempotencyKey" in all.requests[0], false);

  const page = await services.listAdminRequests({ page: "2", limit: "2" });
  assert.deepEqual(page.pagination, {
    page: 2,
    limit: 2,
    total: 3,
    totalPages: 2,
  });
  assert.equal(page.requests.length, 1);

  const byNumber = await services.listAdminRequests({
    search: requests[1].request.requestNumber,
  });
  assert.equal(byNumber.requests.length, 1);
  assert.equal(byNumber.requests[0]._id, requests[1].request._id);

  const byCustomerName = await services.listAdminRequests({ search: "karim" });
  assert.equal(byCustomerName.requests.length, 1);
  assert.equal(
    byCustomerName.requests[0].customerSnapshot.name,
    "Karim Ahmed",
  );
  assert.equal(
    byCustomerName.requests[0].customerSnapshot.phoneNumber,
    undefined,
  );

  const byRegexCharacter = await services.listAdminRequests({
    search: ".*",
  });
  assert.equal(byRegexCharacter.requests.length, 0);

  const requested = await services.listAdminRequests({
    requestStatus: "REQUESTED",
    paymentStatus: "UNPAID",
  });
  assert.equal(requested.requests.length, 3);

  const approved = await services.listAdminRequests({
    requestStatus: "APPROVED",
  });
  assert.equal(approved.requests.length, 0);
  assert.equal(approved.pagination.totalPages, 0);

  const paid = await services.listAdminRequests({ paymentStatus: "PAID" });
  assert.equal(paid.requests.length, 0);
});

test("admin request detail returns full read-only data and maps errors", async () => {
  const { services, requests } = await setupAdmin();
  const detail = await services.getAdminRequest(requests[0].request._id);

  assert.equal(detail._id, requests[0].request._id);
  assert.equal(detail.requestNumber, requests[0].request.requestNumber);
  assert.equal(detail.customerSnapshot.name, "Rahim Uddin");
  assert.equal(detail.pickupAddress, "House 12, Road 5, Dhanmondi");
  assert.equal(detail.preferredPickupDate, "2026-12-31");
  assert.equal(detail.preferredTimeSlot, "MORNING");
  assert.equal(detail.items.length, 1);
  assert.equal(detail.items[0].categoryName, "Paper");
  assert.equal(detail.items[0].lineSubtotal, "21");
  assert.equal(detail.requestStatus, "REQUESTED");
  assert.equal(detail.paymentStatus, "UNPAID");
  assert.equal("idempotencyKey" in detail, false);

  await assertAppError(
    services.getAdminRequest("not-an-object-id"),
    400,
    ERROR_CODES.VALIDATION_ERROR,
  );
  await assertAppError(
    services.getAdminRequest("000000000000000000000000"),
    404,
    ERROR_CODES.REQUEST_NOT_FOUND,
  );
});

test("admin list errors map to 500 and invalid queries to 400", async () => {
  const fake = createFakeRepository();
  const { services } = createTestServices(fake);

  await assertAppError(
    services.listAdminRequests({ requestStatus: "NOPE" }),
    400,
    ERROR_CODES.VALIDATION_ERROR,
  );
  await assertAppError(
    services.listAdminRequests({ page: "0" }),
    400,
    ERROR_CODES.VALIDATION_ERROR,
  );

  fake.repo.listRequests = async () => {
    throw new Error("database offline");
  };
  await assertAppError(
    services.listAdminRequests({}),
    500,
    ERROR_CODES.INTERNAL_ERROR,
  );
});
