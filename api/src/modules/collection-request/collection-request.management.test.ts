import assert from "node:assert/strict";
import test from "node:test";
import AppError from "../../errors/AppError.js";
import {
  createFakeRepository,
  createTestServices,
  makeCustomer,
  makeValidRequestInput,
  seedCatalog,
} from "./collection-request.test-helpers.js";

const adminHeaders = new Headers({ authorization: "Bearer admin-token" });
const operator = (id: string, overrides: { role?: string; banned?: boolean } = {}) => ({
  id,
  role: overrides.role ?? "operator",
  banned: overrides.banned ?? false,
});

const createSetup = async (deliveryFails = false) => {
  const fake = createFakeRepository();
  const { area, category } = seedCatalog(fake.state);
  let shouldFailDelivery = deliveryFails;
  const services = createTestServices(fake, {
    operatorDirectory: {
      getUser: async (_headers, id) =>
        id === "missing"
          ? null
          : operator(
              id,
              id === "inactive"
                ? { banned: true }
                : id === "wrong-role"
                  ? { role: "customer" }
                  : {},
            ),
    },
    withOperatorLocks: async (_ids, action) =>
      action({
        assertOwned: async () => {},
        setStatus: async () => {},
        runFenced: (operation) => operation(),
      }),
    deliverOutbox: async (requestId) => {
      if (shouldFailDelivery) throw new Error("notification store unavailable");
      const events = await fake.repo.getPendingNotificationEvents(requestId);
      for (const event of events) {
        const claimToken = `manual-${event.eventKey}`;
        const claim = await fake.repo.claimPendingNotificationEvent({
          now: new Date(),
          claimToken,
          claimExpiresAt: new Date(Date.now() + 60_000),
          requestId,
        });
        if (!claim) continue;
        await fake.repo.markNotificationEventDelivered(
          requestId,
          claim.event.eventKey,
          claimToken,
          new Date(),
        );
      }
      return events.length;
    },
  });
  const customer = makeCustomer();
  const input = makeValidRequestInput(String(area._id), String(category._id));
  const preview = await services.services.preview(customer, input);
  const created = await services.services.createRequest(
    customer,
    { ...input, reviewToken: preview.reviewToken },
    `management-${Math.random()}`,
  );
  return {
    fake,
    requestId: created.request._id,
    services: services.services,
    setDeliveryFailure: (value: boolean) => {
      shouldFailDelivery = value;
    },
  };
};

const assertAppError = async (
  action: Promise<unknown>,
  statusCode: number,
): Promise<AppError> => {
  await assert.rejects(action, (error: unknown) => {
    assert.ok(error instanceof AppError);
    assert.equal(error.statusCode, statusCode);
    return true;
  });
  return new AppError(statusCode, "asserted");
};

test("approval atomically assigns once, records history, and persists retriable notification intent", async () => {
  const setup = await createSetup(true);
  const originalError = console.error;
  console.error = () => undefined;
  try {
    const [first, second] = await Promise.allSettled([
      setup.services.approveRequest(
        adminHeaders,
        setup.requestId,
        "operator-1",
        "admin-1",
      ),
      setup.services.approveRequest(
        adminHeaders,
        setup.requestId,
        "operator-2",
        "admin-2",
      ),
    ]);
    const successes = [first, second].filter(
      (result) => result.status === "fulfilled",
    );
    const failures = [first, second].filter(
      (result) => result.status === "rejected",
    );
    assert.equal(successes.length, 1);
    assert.equal(failures.length, 1);
    assert.ok(
      failures[0]?.status === "rejected" &&
        failures[0].reason instanceof AppError &&
        failures[0].reason.statusCode === 409,
    );

    const stored = setup.fake.state.requests.get(setup.requestId);
    assert.equal(stored?.requestStatus, "APPROVED");
    assert.equal(stored?.assignmentHistory?.length, 1);
    assert.equal(stored?.assignmentHistory?.[0]?.action, "ASSIGNED");
    assert.equal(stored?.assignmentHistory?.[0]?.previousOperatorId, null);
    assert.equal(stored?.assignmentHistory?.[0]?.changedBy, "admin-1");
    assert.equal(stored?.notificationOutbox?.length, 2);
    assert.ok(
      stored?.notificationOutbox?.every(
        (event) => event.recipientId === "customer-1" || event.recipientId.startsWith("operator-"),
      ),
    );

    setup.setDeliveryFailure(false);
    const retried = await setup.services.retryRequestNotifications(setup.requestId);
    assert.equal(retried, 2);
    assert.ok(
      stored?.notificationOutbox?.every((event) => event.deliveredAt instanceof Date),
    );
  } finally {
    console.error = originalError;
  }
});

test("approval rejects inactive or missing operators and rejected requests cannot be approved", async () => {
  const first = await createSetup();
  await assertAppError(
    first.services.approveRequest(adminHeaders, first.requestId, "missing", "admin-1"),
    404,
  );
  await assertAppError(
    first.services.approveRequest(adminHeaders, first.requestId, "inactive", "admin-1"),
    409,
  );

  const rejected = await createSetup();
  const result = await rejected.services.rejectRequest(
    rejected.requestId,
    "  outside service area  ",
    "admin-1",
  );
  assert.equal(result.requestStatus, "REJECTED");
  assert.equal(result.rejection?.reason, "outside service area");
  assert.equal(result.rejection?.rejectedBy, "admin-1");
  await assertAppError(
    rejected.services.approveRequest(
      adminHeaders,
      rejected.requestId,
      "operator-1",
      "admin-1",
    ),
    409,
  );
  await assertAppError(
    rejected.services.rejectRequest(rejected.requestId, "again", "admin-1"),
    409,
  );
});

test("scheduling changes only APPROVED requests with an active assigned Operator", async () => {
  const setup = await createSetup();
  const approved = await setup.services.approveRequest(
    adminHeaders,
    setup.requestId,
    "operator-1",
    "admin-1",
  );
  const originalPickup = {
    date: approved.preferredPickupDate,
    time: approved.preferredTimeSlot,
    paymentStatus: approved.paymentStatus,
    operatorId: approved.operatorId,
  };

  const scheduled = await setup.services.scheduleRequest(
    adminHeaders,
    setup.requestId,
  );
  assert.equal(scheduled.requestStatus, "SCHEDULED");
  assert.deepEqual(
    {
      date: scheduled.preferredPickupDate,
      time: scheduled.preferredTimeSlot,
      paymentStatus: scheduled.paymentStatus,
      operatorId: scheduled.operatorId,
    },
    originalPickup,
  );
  assert.equal(scheduled.assignmentHistory.length, 1);
  assert.ok(
    await setup.services.startCollection(setup.requestId, "operator-1"),
  );
  await assertAppError(
    setup.services.scheduleRequest(adminHeaders, setup.requestId),
    409,
  );

  const unassigned = await createSetup();
  const unassignedRecord = unassigned.fake.state.requests.get(
    unassigned.requestId,
  );
  assert.ok(unassignedRecord);
  unassignedRecord.requestStatus = "APPROVED";
  unassignedRecord.operatorId = null;
  await assertAppError(
    unassigned.services.scheduleRequest(adminHeaders, unassigned.requestId),
    409,
  );

  const inactive = await createSetup();
  const inactiveRecord = inactive.fake.state.requests.get(inactive.requestId);
  assert.ok(inactiveRecord);
  inactiveRecord.requestStatus = "APPROVED";
  inactiveRecord.operatorId = "inactive";
  await assertAppError(
    inactive.services.scheduleRequest(adminHeaders, inactive.requestId),
    409,
  );

  const wrongRole = await createSetup();
  const wrongRoleRecord = wrongRole.fake.state.requests.get(
    wrongRole.requestId,
  );
  assert.ok(wrongRoleRecord);
  wrongRoleRecord.requestStatus = "APPROVED";
  wrongRoleRecord.operatorId = "wrong-role";
  await assertAppError(
    wrongRole.services.scheduleRequest(adminHeaders, wrongRole.requestId),
    404,
  );
});

test("reassignment preserves history and collection start is assigned-only and one-time", async () => {
  const setup = await createSetup();
  await setup.services.approveRequest(
    adminHeaders,
    setup.requestId,
    "operator-1",
    "admin-1",
  );
  const stored = setup.fake.state.requests.get(setup.requestId);
  assert.ok(stored);
  stored.requestStatus = "SCHEDULED";

  const reassigned = await setup.services.reassignRequest(
    adminHeaders,
    setup.requestId,
    { operatorId: "operator-2", reason: "  schedule conflict  " },
    "admin-1",
  );
  assert.equal(reassigned.operatorId, "operator-2");
  assert.equal(reassigned.requestStatus, "SCHEDULED");
  assert.equal(reassigned.assignmentHistory.length, 2);
  assert.equal(reassigned.assignmentHistory[1]?.reason, "schedule conflict");

  await assertAppError(
    setup.services.reassignRequest(
      adminHeaders,
      setup.requestId,
      { operatorId: "operator-2", reason: "same operator" },
      "admin-1",
    ),
    409,
  );
  await assertAppError(
    setup.services.startCollection(setup.requestId, "operator-1"),
    409,
  );
  const started = await setup.services.startCollection(
    setup.requestId,
    "operator-2",
  );
  assert.ok(started.collectionStartedAt);
  await assertAppError(
    setup.services.startCollection(setup.requestId, "operator-2"),
    409,
  );
  await assertAppError(
    setup.services.reassignRequest(
      adminHeaders,
      setup.requestId,
      { operatorId: "operator-3", reason: "after collection started" },
      "admin-1",
    ),
    409,
  );
});

test("reject and reassignment validate trimmed bounded reasons", async () => {
  const rejected = await createSetup();
  await assertAppError(
    rejected.services.rejectRequest(rejected.requestId, "  ", "admin-1"),
    400,
  );
  await assertAppError(
    rejected.services.rejectRequest(rejected.requestId, "x".repeat(501), "admin-1"),
    400,
  );
  await assertAppError(
    rejected.services.reassignRequest(
      adminHeaders,
      rejected.requestId,
      { operatorId: "operator-1", reason: "" },
      "admin-1",
    ),
    400,
  );
});

test("approval versus rejection and reassignment versus collection start have one atomic winner", async () => {
  const approvalRace = await createSetup();
  const firstRace = await Promise.allSettled([
    approvalRace.services.approveRequest(
      adminHeaders,
      approvalRace.requestId,
      "operator-1",
      "admin-1",
    ),
    approvalRace.services.rejectRequest(
      approvalRace.requestId,
      "no capacity",
      "admin-2",
    ),
  ]);
  assert.equal(
    firstRace.filter((result) => result.status === "fulfilled").length,
    1,
  );
  const racedRequest = approvalRace.fake.state.requests.get(
    approvalRace.requestId,
  );
  assert.ok(
    racedRequest?.requestStatus === "APPROVED" ||
      racedRequest?.requestStatus === "REJECTED",
  );
  assert.equal(
    (racedRequest?.assignmentHistory ?? []).length,
    racedRequest?.requestStatus === "APPROVED" ? 1 : 0,
  );

  const collectionRace = await createSetup();
  await collectionRace.services.approveRequest(
    adminHeaders,
    collectionRace.requestId,
    "operator-1",
    "admin-1",
  );
  const stored = collectionRace.fake.state.requests.get(
    collectionRace.requestId,
  );
  assert.ok(stored);
  stored.requestStatus = "SCHEDULED";

  const secondRace = await Promise.allSettled([
    collectionRace.services.reassignRequest(
      adminHeaders,
      collectionRace.requestId,
      { operatorId: "operator-2", reason: "coverage" },
      "admin-1",
    ),
    collectionRace.services.startCollection(
      collectionRace.requestId,
      "operator-1",
    ),
  ]);
  assert.equal(
    secondRace.filter((result) => result.status === "fulfilled").length,
    1,
  );
  const history = stored.assignmentHistory ?? [];
  assert.equal(history.length, 1 + (stored.operatorId === "operator-2" ? 1 : 0));
  assert.equal(
    stored.collectionStartedAt instanceof Date,
    stored.operatorId === "operator-1",
  );
});
