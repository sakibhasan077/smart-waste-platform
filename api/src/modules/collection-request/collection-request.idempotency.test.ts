import assert from "node:assert/strict";
import test from "node:test";
import { Types } from "mongoose";
import AppError from "../../errors/AppError.js";
import { ERROR_CODES } from "./collection-request.constants.js";
import {
  computeRequestFingerprint,
  createCollectionRequestServices,
} from "./collection-request.service.js";
import { normalizePreviewRequestInput } from "./collection-request.validation.js";
import {
  TEST_NOW,
  TEST_SECRET,
  createFakeRepository,
  createTestServices,
  makeCustomer,
  makeImage,
  makeValidRequestInput,
  seedCatalog,
} from "./collection-request.test-helpers.js";
import type { RequestSubmission } from "./collection-request.interface.js";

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

const submissionKey = (customerId: string, idempotencyKey: string): string =>
  `${customerId}::${idempotencyKey}`;

const seedSubmission = async (
  fake: ReturnType<typeof createFakeRepository>,
  params: {
    customerId: string;
    idempotencyKey: string;
    input: Record<string, unknown>;
    lockToken?: string;
    attemptRequestId?: Types.ObjectId;
    leaseExpiresAt?: Date;
    status?: RequestSubmission["status"];
    completedRequestId?: Types.ObjectId;
  },
) => {
  const normalized = normalizePreviewRequestInput(params.input, TEST_NOW);
  const attemptRequestId = params.attemptRequestId ?? new Types.ObjectId();
  await fake.repo.createSubmission({
    customerId: params.customerId,
    idempotencyKey: params.idempotencyKey,
    fingerprint: computeRequestFingerprint(normalized),
    status: params.status ?? "PROCESSING",
    lockToken: params.lockToken ?? "old-lock-token",
    attemptRequestId,
    lockedAt: new Date(TEST_NOW.getTime() - 60_000),
    leaseExpiresAt:
      params.leaseExpiresAt ?? new Date(TEST_NOW.getTime() - 1_000),
    ...(params.completedRequestId
      ? { completedRequestId: params.completedRequestId }
      : {}),
  });
  return attemptRequestId;
};

test("takeover atomically rotates lockToken and attemptRequestId, and only one concurrent takeover wins", async () => {
  const fake = createFakeRepository();
  const { area, category } = seedCatalog(fake.state);
  const input = makeValidRequestInput(String(area._id), String(category._id));
  const oldAttemptId = await seedSubmission(fake, {
    customerId: "customer-1",
    idempotencyKey: "takeover-key",
    input,
    lockToken: "observed-lock",
  });

  const newAttemptA = new Types.ObjectId();
  const newAttemptB = new Types.ObjectId();
  const takeoverBase = {
    customerId: "customer-1",
    idempotencyKey: "takeover-key",
    observedLockToken: "observed-lock",
    now: TEST_NOW,
    leaseExpiresAt: new Date(TEST_NOW.getTime() + 30_000),
  };

  const [first, second] = await Promise.all([
    fake.repo.takeoverSubmission({
      ...takeoverBase,
      newLockToken: "lock-a",
      newAttemptRequestId: newAttemptA,
    }),
    fake.repo.takeoverSubmission({
      ...takeoverBase,
      newLockToken: "lock-b",
      newAttemptRequestId: newAttemptB,
    }),
  ]);

  const winners = [first, second].filter((result) => result !== null);
  assert.equal(winners.length, 1);
  const winner = winners[0];
  assert.notEqual(winner.lockToken, "observed-lock");
  assert.notEqual(winner.attemptRequestId.toString(), oldAttemptId.toString());

  const stored = fake.state.submissions.get(
    submissionKey("customer-1", "takeover-key"),
  );
  assert.ok(stored);
  assert.equal(stored.status, "PROCESSING");
  assert.equal(stored.lockToken, winner.lockToken);
  assert.equal(stored.attemptRequestId.toString(), winner.attemptRequestId.toString());
});

test("expired reservation takeover rotates lease and releases only the old attempt's images", async () => {
  const { fake, area, category } = (() => {
    const repo = createFakeRepository();
    const catalog = seedCatalog(repo.state);
    return { fake: repo, ...catalog };
  })();
  const input = makeValidRequestInput(String(area._id), String(category._id));
  const oldAttemptId = await seedSubmission(fake, {
    customerId: "customer-1",
    idempotencyKey: "takeover-service-key",
    input,
    lockToken: "old-lock-token",
  });

  const oldAttemptImage = makeImage({
    status: "CLAIMED",
    requestId: oldAttemptId,
  });
  fake.state.images.set(String(oldAttemptImage._id), oldAttemptImage);
  const unrelatedClaimedImage = makeImage({
    _id: makeImage()._id,
    url: "https://i.ibb.co/example/unrelated.png",
    status: "CLAIMED",
    requestId: new Types.ObjectId(),
  });
  fake.state.images.set(
    String(unrelatedClaimedImage._id),
    unrelatedClaimedImage,
  );

  const { services } = createTestServices(fake);
  const preview = await services.preview(makeCustomer(), input);
  const created = await services.createRequest(
    makeCustomer(),
    { ...input, reviewToken: preview.reviewToken },
    "takeover-service-key",
  );

  assert.equal(created.replayed, false);
  assert.equal(created.request.requestNumber, "ECO-20261230-0001");
  assert.equal(fake.counters.takeoverSubmissionCalls, 1);

  const storedSubmission = fake.state.submissions.get(
    submissionKey("customer-1", "takeover-service-key"),
  );
  assert.ok(storedSubmission);
  assert.equal(storedSubmission.status, "COMPLETED");
  assert.notEqual(storedSubmission.lockToken, "old-lock-token");
  assert.notEqual(
    storedSubmission.attemptRequestId.toString(),
    oldAttemptId.toString(),
  );
  assert.equal(
    created.request._id,
    storedSubmission.attemptRequestId.toString(),
  );

  // Old attempt images are released; unrelated attempts stay claimed.
  assert.equal(oldAttemptImage.status, "AVAILABLE");
  assert.equal(oldAttemptImage.requestId, undefined);
  assert.equal(unrelatedClaimedImage.status, "CLAIMED");
});

test("active lease blocks concurrent processing with 409 REQUEST_IN_PROGRESS and no writes", async () => {
  const fake = createFakeRepository();
  const { area, category } = seedCatalog(fake.state);
  const input = makeValidRequestInput(String(area._id), String(category._id));
  await seedSubmission(fake, {
    customerId: "customer-1",
    idempotencyKey: "active-lease-key",
    input,
    lockToken: "active-lock",
    leaseExpiresAt: new Date(TEST_NOW.getTime() + 60_000),
  });
  const { services } = createTestServices(fake);
  const preview = await services.preview(makeCustomer(), input);

  await assertAppError(
    services.createRequest(
      makeCustomer(),
      { ...input, reviewToken: preview.reviewToken },
      "active-lease-key",
    ),
    409,
    ERROR_CODES.REQUEST_IN_PROGRESS,
  );
  assert.equal(fake.counters.nextRequestSequenceCalls, 0);
  assert.equal(fake.counters.createRequestCalls, 0);
  assert.equal(fake.state.requests.size, 0);
  const stored = fake.state.submissions.get(
    submissionKey("customer-1", "active-lease-key"),
  );
  assert.equal(stored?.lockToken, "active-lock");
  assert.equal(stored?.status, "PROCESSING");
});

test("worker whose lease was taken over before the fence check cannot allocate a number, insert, or reset the newer reservation", async () => {
  const fake = createFakeRepository();
  const { area, category } = seedCatalog(fake.state);
  const input = makeValidRequestInput(String(area._id), String(category._id));
  const newerAttemptId = new Types.ObjectId();
  fake.hooks.beforeFenceCheck = () => {
    const stored = fake.state.submissions.get(
      submissionKey("customer-1", "stale-worker-key"),
    );
    if (stored) {
      stored.lockToken = "newer-lock-token";
      stored.attemptRequestId = newerAttemptId;
      stored.leaseExpiresAt = new Date(TEST_NOW.getTime() + 60_000);
    }
  };

  const { services } = createTestServices(fake);
  const preview = await services.preview(makeCustomer(), input);
  await assertAppError(
    services.createRequest(
      makeCustomer(),
      { ...input, reviewToken: preview.reviewToken },
      "stale-worker-key",
    ),
    409,
    ERROR_CODES.REQUEST_IN_PROGRESS,
  );

  assert.equal(fake.counters.nextRequestSequenceCalls, 0);
  assert.equal(fake.counters.createRequestCalls, 0);
  assert.equal(fake.state.requests.size, 0);

  // The stale worker's conditional release must not delete the newer reservation.
  const stored = fake.state.submissions.get(
    submissionKey("customer-1", "stale-worker-key"),
  );
  assert.ok(stored);
  assert.equal(stored.status, "PROCESSING");
  assert.equal(stored.lockToken, "newer-lock-token");
  assert.equal(stored.attemptRequestId.toString(), newerAttemptId.toString());
});

test("stale worker claiming images only releases its own attemptRequestId, never the newer attempt's images", async () => {
  const fake = createFakeRepository();
  const { area, category } = seedCatalog(fake.state);
  const ownImage = makeImage();
  fake.state.images.set(String(ownImage._id), ownImage);
  const newerImage = makeImage({
    _id: makeImage()._id,
    url: "https://i.ibb.co/example/newer.png",
    status: "CLAIMED",
    requestId: new Types.ObjectId(),
  });
  fake.state.images.set(String(newerImage._id), newerImage);

  const input = makeValidRequestInput(String(area._id), String(category._id), {
    imageId: String(ownImage._id),
  });

  let capturedAttemptId: Types.ObjectId | null = null;
  let mutated = false;
  fake.hooks.beforeFenceCheck = () => {
    if (mutated) {
      return;
    }
    const stored = fake.state.submissions.get(
      submissionKey("customer-1", "stale-image-key"),
    );
    if (stored && stored.status === "PROCESSING") {
      // Only simulate takeover after the current worker has claimed its image.
      if (ownImage.status === "CLAIMED" && ownImage.requestId) {
        mutated = true;
        capturedAttemptId = new Types.ObjectId(String(ownImage.requestId));
        const newerAttemptId = new Types.ObjectId();
        stored.lockToken = "newer-lock-token";
        stored.attemptRequestId = newerAttemptId;
        stored.leaseExpiresAt = new Date(TEST_NOW.getTime() + 60_000);
        newerImage.requestId = newerAttemptId;
      }
    }
  };

  const { services } = createTestServices(fake);
  const preview = await services.preview(makeCustomer(), input);
  await assertAppError(
    services.createRequest(
      makeCustomer(),
      { ...input, reviewToken: preview.reviewToken },
      "stale-image-key",
    ),
    409,
    ERROR_CODES.REQUEST_IN_PROGRESS,
  );

  assert.equal(mutated, true);
  assert.ok(capturedAttemptId);
  assert.equal(ownImage.status, "AVAILABLE");
  assert.equal(ownImage.requestId, undefined);
  assert.equal(newerImage.status, "CLAIMED");
  assert.equal(newerImage.requestId?.toString(), fake.state.submissions.get(
    submissionKey("customer-1", "stale-image-key"),
  )?.attemptRequestId.toString());
  assert.equal(fake.counters.nextRequestSequenceCalls, 0);
  assert.equal(fake.counters.createRequestCalls, 0);
  assert.equal(fake.state.requests.size, 0);
});

test("stale worker taken over before the commit gate cannot allocate a request number or insert", async () => {
  const fake = createFakeRepository();
  const { area, category } = seedCatalog(fake.state);
  const input = makeValidRequestInput(String(area._id), String(category._id));
  const newerAttemptId = new Types.ObjectId();

  fake.hooks.beforeClaimInsertOwnership = () => {
    const stored = fake.state.submissions.get(
      submissionKey("customer-1", "pre-claim-takeover-key"),
    );
    if (stored) {
      stored.lockToken = "newer-lock-token";
      stored.attemptRequestId = newerAttemptId;
      stored.leaseExpiresAt = new Date(TEST_NOW.getTime() + 60_000);
    }
  };

  const { services } = createTestServices(fake);
  const preview = await services.preview(makeCustomer(), input);
  await assertAppError(
    services.createRequest(
      makeCustomer(),
      { ...input, reviewToken: preview.reviewToken },
      "pre-claim-takeover-key",
    ),
    409,
    ERROR_CODES.REQUEST_IN_PROGRESS,
  );

  assert.equal(fake.counters.claimInsertOwnershipCalls, 1);
  assert.equal(fake.counters.nextRequestSequenceCalls, 0);
  assert.equal(fake.counters.createRequestCalls, 0);
  assert.equal(fake.state.requests.size, 0);
  const stored = fake.state.submissions.get(
    submissionKey("customer-1", "pre-claim-takeover-key"),
  );
  assert.ok(stored);
  assert.equal(stored.lockToken, "newer-lock-token");
  assert.equal(stored.attemptRequestId.toString(), newerAttemptId.toString());
  assert.equal(stored.commitToken, undefined);
});

test("request submission validates ownership, claims commit ownership, allocates number, inserts, then completes in order", async () => {
  const fake = createFakeRepository();
  const { area, category } = seedCatalog(fake.state);
  const input = makeValidRequestInput(String(area._id), String(category._id));
  const { services } = createTestServices(fake);
  const preview = await services.preview(makeCustomer(), input);
  const events: string[] = [];

  const originalFenceCheck = fake.repo.fenceCheck;
  const originalClaimInsertOwnership = fake.repo.claimInsertOwnership;
  const originalNextRequestSequence = fake.repo.nextRequestSequence;
  const originalCreateRequest = fake.repo.createRequest;
  const originalCompleteSubmission = fake.repo.completeSubmission;
  fake.repo.fenceCheck = async (fenceInput) => {
    events.push("fence");
    return originalFenceCheck(fenceInput);
  };
  fake.repo.claimInsertOwnership = async (claimInput) => {
    events.push("claim-ownership");
    return originalClaimInsertOwnership(claimInput);
  };
  fake.repo.nextRequestSequence = async (dateKey) => {
    events.push("allocate-number");
    return originalNextRequestSequence(dateKey);
  };
  fake.repo.createRequest = async (request) => {
    events.push("insert");
    return originalCreateRequest(request);
  };
  fake.repo.completeSubmission = async (completeInput) => {
    events.push("complete");
    return originalCompleteSubmission(completeInput);
  };

  const created = await services.createRequest(
    makeCustomer(),
    { ...input, reviewToken: preview.reviewToken },
    "ordered-commit-key",
  );

  assert.equal(created.replayed, false);
  assert.deepEqual(events, [
    "fence",
    "claim-ownership",
    "allocate-number",
    "insert",
    "complete",
  ]);
});

test("duplicate request-number retries retain commit ownership and keep takeover blocked", async () => {
  const fake = createFakeRepository();
  const { area, category } = seedCatalog(fake.state);
  const input = makeValidRequestInput(String(area._id), String(category._id));
  fake.hooks.requestNumberCollisions = new Set(["ECO-20261230-0001"]);
  const committedTokens: string[] = [];
  const committedLockTokens: string[] = [];

  fake.hooks.beforeCreateRequest = async (request) => {
    const stored = fake.state.submissions.get(
      submissionKey("customer-1", "retry-commit-key"),
    );
    assert.ok(stored);
    assert.equal(stored.status, "PROCESSING");
    assert.equal(stored.commitToken, stored.lockToken);
    if (request.requestNumber === "ECO-20261230-0002") {
      assert.equal(stored.commitToken, committedTokens[0]);
      assert.equal(stored.lockToken, committedLockTokens[0]);
    }
    committedTokens.push(stored.commitToken as string);
    committedLockTokens.push(stored.lockToken);

    // Even while the lease is expired, takeover must fail once commit
    // ownership is held by this worker.
    const originalLeaseExpiry = stored.leaseExpiresAt;
    stored.leaseExpiresAt = new Date(TEST_NOW.getTime() - 1_000);
    const taken = await fake.repo.takeoverSubmission({
      customerId: "customer-1",
      idempotencyKey: "retry-commit-key",
      observedLockToken: stored.lockToken,
      newLockToken: "worker-b-lock",
      newAttemptRequestId: new Types.ObjectId(),
      now: TEST_NOW,
      leaseExpiresAt: new Date(TEST_NOW.getTime() + 60_000),
    });
    stored.leaseExpiresAt = originalLeaseExpiry;
    assert.equal(taken, null);
  };

  const { services } = createTestServices(fake);
  const preview = await services.preview(makeCustomer(), input);
  const created = await services.createRequest(
    makeCustomer(),
    { ...input, reviewToken: preview.reviewToken },
    "retry-commit-key",
  );

  assert.equal(created.request.requestNumber, "ECO-20261230-0002");
  assert.equal(fake.counters.nextRequestSequenceCalls, 2);
  assert.equal(fake.counters.createRequestCalls, 2);
  assert.equal(fake.counters.claimInsertOwnershipCalls, 2);
  assert.equal(committedTokens.length, 2);
  assert.equal(committedTokens[0], committedTokens[1]);
  assert.equal(committedLockTokens[0], committedLockTokens[1]);
  assert.equal(fake.state.requests.size, 1);
  const stored = fake.state.submissions.get(
    submissionKey("customer-1", "retry-commit-key"),
  );
  assert.ok(stored);
  assert.equal(stored.status, "COMPLETED");
  assert.equal(stored.commitToken, stored.lockToken);
});

test("pre-insert failure after commit claim releases only this worker's commit reservation and images", async () => {
  const fake = createFakeRepository();
  const { area, category } = seedCatalog(fake.state);
  const image = makeImage();
  fake.state.images.set(String(image._id), image);
  const input = makeValidRequestInput(String(area._id), String(category._id), {
    imageId: String(image._id),
  });
  const { services } = createTestServices(fake);
  const preview = await services.preview(makeCustomer(), input);

  let commitClaimSeen = false;
  fake.repo.nextRequestSequence = async () => {
    const stored = fake.state.submissions.get(
      submissionKey("customer-1", "pre-insert-failure-key"),
    );
    assert.ok(stored);
    assert.equal(stored.commitToken, stored.lockToken);
    commitClaimSeen = true;
    throw new Error("counter unavailable");
  };

  await assertAppError(
    services.createRequest(
      makeCustomer(),
      { ...input, reviewToken: preview.reviewToken },
      "pre-insert-failure-key",
    ),
    500,
  );

  assert.equal(commitClaimSeen, true);
  assert.equal(fake.counters.nextRequestSequenceCalls, 0);
  assert.equal(fake.counters.createRequestCalls, 0);
  assert.equal(fake.state.requests.size, 0);
  assert.equal(
    fake.state.submissions.has(
      submissionKey("customer-1", "pre-insert-failure-key"),
    ),
    false,
  );
  assert.equal(image.status, "AVAILABLE");
  assert.equal(image.requestId, undefined);
  assert.equal(fake.counters.releaseSubmissionCalls, 1);
  assert.equal(fake.counters.releaseImagesCalls, 1);
});

test("stale worker cannot release, complete, or clear another worker's commit claim", async () => {
  const fake = createFakeRepository();
  const { area, category } = seedCatalog(fake.state);
  const input = makeValidRequestInput(String(area._id), String(category._id));
  const attemptB = await seedSubmission(fake, {
    customerId: "customer-1",
    idempotencyKey: "other-commit-key",
    input,
    lockToken: "worker-b-lock",
    leaseExpiresAt: new Date(TEST_NOW.getTime() + 60_000),
  });
  const stored = fake.state.submissions.get(
    submissionKey("customer-1", "other-commit-key"),
  );
  assert.ok(stored);
  stored.commitToken = "worker-b-lock";
  stored.committedAt = TEST_NOW;

  assert.equal(
    await fake.repo.releaseSubmission({
      customerId: "customer-1",
      idempotencyKey: "other-commit-key",
      lockToken: "stale-worker-a-lock",
    }),
    false,
  );
  assert.equal(
    await fake.repo.completeSubmission({
      customerId: "customer-1",
      idempotencyKey: "other-commit-key",
      lockToken: "stale-worker-a-lock",
      completedRequestId: new Types.ObjectId(),
    }),
    false,
  );
  assert.equal(
    await fake.repo.claimInsertOwnership({
      customerId: "customer-1",
      idempotencyKey: "other-commit-key",
      lockToken: "stale-worker-a-lock",
      now: TEST_NOW,
    }),
    false,
  );

  assert.equal(
    fake.state.submissions.has(
      submissionKey("customer-1", "other-commit-key"),
    ),
    true,
  );
  assert.equal(stored.status, "PROCESSING");
  assert.equal(stored.lockToken, "worker-b-lock");
  assert.equal(stored.commitToken, "worker-b-lock");
  assert.equal(stored.attemptRequestId.toString(), attemptB.toString());
  assert.equal(stored.completedRequestId, undefined);
});

test("expired commit-owned reservation without an inserted request is not silently taken over", async () => {
  const fake = createFakeRepository();
  const { area, category } = seedCatalog(fake.state);
  const input = makeValidRequestInput(String(area._id), String(category._id));
  const attemptId = await seedSubmission(fake, {
    customerId: "customer-1",
    idempotencyKey: "crashed-commit-key",
    input,
    lockToken: "crashed-worker-lock",
    leaseExpiresAt: new Date(TEST_NOW.getTime() - 1_000),
  });
  const stored = fake.state.submissions.get(
    submissionKey("customer-1", "crashed-commit-key"),
  );
  assert.ok(stored);
  stored.commitToken = "crashed-worker-lock";
  stored.committedAt = new Date(TEST_NOW.getTime() - 60_000);

  const { services } = createTestServices(fake);
  const preview = await services.preview(makeCustomer(), input);
  await assertAppError(
    services.createRequest(
      makeCustomer(),
      { ...input, reviewToken: preview.reviewToken },
      "crashed-commit-key",
    ),
    409,
    ERROR_CODES.REQUEST_IN_PROGRESS,
  );

  assert.equal(fake.counters.nextRequestSequenceCalls, 0);
  assert.equal(fake.counters.createRequestCalls, 0);
  assert.equal(fake.state.requests.size, 0);
  assert.equal(stored.status, "PROCESSING");
  assert.equal(stored.lockToken, "crashed-worker-lock");
  assert.equal(stored.commitToken, "crashed-worker-lock");
  assert.equal(stored.attemptRequestId.toString(), attemptId.toString());
});

test("stale completion update fails when lockToken changed and does not overwrite newer state", async () => {
  const fake = createFakeRepository();
  const { area, category } = seedCatalog(fake.state);
  const input = makeValidRequestInput(String(area._id), String(category._id));
  const oldAttemptId = await seedSubmission(fake, {
    customerId: "customer-1",
    idempotencyKey: "completion-fence-key",
    input,
    lockToken: "worker-lock",
    leaseExpiresAt: new Date(TEST_NOW.getTime() + 60_000),
  });

  assert.equal(
    await fake.repo.completeSubmission({
      customerId: "customer-1",
      idempotencyKey: "completion-fence-key",
      lockToken: "wrong-lock",
      completedRequestId: new Types.ObjectId(),
    }),
    false,
  );
  const stored = fake.state.submissions.get(
    submissionKey("customer-1", "completion-fence-key"),
  );
  assert.equal(stored?.status, "PROCESSING");
  assert.equal(stored?.completedRequestId, undefined);
  assert.equal(
    await fake.repo.completeSubmission({
      customerId: "customer-1",
      idempotencyKey: "completion-fence-key",
      lockToken: "worker-lock",
      completedRequestId: oldAttemptId,
    }),
    true,
  );
});

test("takeover reconciles a request already inserted by the previous attempt without releasing its images", async () => {
  const fake = createFakeRepository();
  const { area, category } = seedCatalog(fake.state);
  const input = makeValidRequestInput(String(area._id), String(category._id));
  const previousAttemptId = new Types.ObjectId();
  const previousImage = makeImage({
    status: "CLAIMED",
    requestId: previousAttemptId,
  });
  fake.state.images.set(String(previousImage._id), previousImage);

  const previousRequest = {
    _id: previousAttemptId,
    requestNumber: "ECO-20261230-0007",
    customerId: "customer-1",
    customerSnapshot: {
      name: "Rahim Uddin",
      email: "rahim@example.com",
      phoneNumber: "01712345678",
    },
    serviceAreaId: String(area._id),
    serviceAreaSnapshot: { name: "Dhaka", cityOrDistrict: "Dhaka" },
    items: [
      {
        categoryId: String(category._id),
        categoryName: "Paper",
        pricePerKg: 10.5,
        estimatedWeight: 2,
        lineSubtotal: "21",
        imageId: String(previousImage._id),
        imageUrl: previousImage.url,
      },
    ],
    pickupAddress: input.pickupAddress,
    preferredPickupDate: input.preferredPickupDate,
    preferredTimeSlot: input.preferredTimeSlot,
    requestStatus: "REQUESTED",
    paymentStatus: "UNPAID",
    estimatedFee: 21,
    currency: "BDT",
    idempotencyKey: "reconcile-key",
    createdAt: TEST_NOW,
    updatedAt: TEST_NOW,
  } as const;
  fake.state.requests.set(
    String(previousAttemptId),
    previousRequest as unknown as Parameters<
      typeof fake.state.requests.set
    >[1],
 );

  await seedSubmission(fake, {
    customerId: "customer-1",
    idempotencyKey: "reconcile-key",
    input,
    lockToken: "crashed-lock",
    attemptRequestId: previousAttemptId,
  });

  const { services } = createTestServices(fake);
  const preview = await services.preview(makeCustomer(), input);
  const result = await services.createRequest(
    makeCustomer(),
    { ...input, reviewToken: preview.reviewToken },
    "reconcile-key",
  );

  assert.equal(result.replayed, true);
  assert.equal(result.request._id, previousAttemptId.toString());
  assert.equal(result.request.requestNumber, "ECO-20261230-0007");
  assert.equal(fake.counters.nextRequestSequenceCalls, 0);
  assert.equal(fake.counters.createRequestCalls, 0);
  assert.equal(previousImage.status, "CLAIMED");
  assert.equal(previousImage.requestId?.toString(), previousAttemptId.toString());

  const stored = fake.state.submissions.get(
    submissionKey("customer-1", "reconcile-key"),
  );
  assert.equal(stored?.status, "COMPLETED");
  assert.equal(stored?.completedRequestId?.toString(), previousAttemptId.toString());
});

test("stale worker that passed its final pre-insert fence check cannot insert after CAS takeover", async () => {
  const fake = createFakeRepository();
  const { area, category } = seedCatalog(fake.state);
  const input = makeValidRequestInput(String(area._id), String(category._id));
  const workerBAttemptId = new Types.ObjectId();
  let takeoverSucceeded = false;

  fake.hooks.beforeClaimInsertOwnership = async (fenceInput) => {
    if (takeoverSucceeded) {
      return;
    }
    const stored = fake.state.submissions.get(
      submissionKey(fenceInput.customerId, fenceInput.idempotencyKey),
    );
    assert.ok(stored);
    // Worker A has already passed its final pre-insert fence check.
    // Its lease expires and Worker B takes over via CAS before A inserts.
    stored.leaseExpiresAt = new Date(TEST_NOW.getTime() - 1_000);
    const taken = await fake.repo.takeoverSubmission({
      customerId: fenceInput.customerId,
      idempotencyKey: fenceInput.idempotencyKey,
      observedLockToken: stored.lockToken,
      newLockToken: "worker-b-lock",
      newAttemptRequestId: workerBAttemptId,
      now: TEST_NOW,
      leaseExpiresAt: new Date(TEST_NOW.getTime() + 60_000),
    });
    takeoverSucceeded = taken !== null;
  };

  const { services } = createTestServices(fake);
  const preview = await services.preview(makeCustomer(), input);
  await assertAppError(
    services.createRequest(
      makeCustomer(),
      { ...input, reviewToken: preview.reviewToken },
      "post-fence-race-key",
    ),
    409,
    ERROR_CODES.REQUEST_IN_PROGRESS,
  );

  assert.equal(takeoverSucceeded, true);
  assert.equal(fake.counters.nextRequestSequenceCalls, 0);
  assert.equal(fake.counters.createRequestCalls, 0);
  assert.equal(fake.state.requests.size, 0);
  const stored = fake.state.submissions.get(
    submissionKey("customer-1", "post-fence-race-key"),
  );
  assert.ok(stored);
  assert.equal(stored.status, "PROCESSING");
  assert.equal(stored.lockToken, "worker-b-lock");
  assert.equal(stored.attemptRequestId.toString(), workerBAttemptId.toString());
});

test("takeover cannot rotate a reservation after insert ownership is claimed", async () => {
  const fake = createFakeRepository();
  const { area, category } = seedCatalog(fake.state);
  const input = makeValidRequestInput(String(area._id), String(category._id));
  const attemptA = await seedSubmission(fake, {
    customerId: "customer-1",
    idempotencyKey: "commit-gate-key",
    input,
    lockToken: "worker-a-lock",
    leaseExpiresAt: new Date(TEST_NOW.getTime() + 60_000),
  });

  assert.equal(
    await fake.repo.claimInsertOwnership({
      customerId: "customer-1",
      idempotencyKey: "commit-gate-key",
      lockToken: "worker-a-lock",
      now: TEST_NOW,
    }),
    true,
  );

  const stored = fake.state.submissions.get(
    submissionKey("customer-1", "commit-gate-key"),
  );
  assert.ok(stored);
  stored.leaseExpiresAt = new Date(TEST_NOW.getTime() - 1_000);

  const taken = await fake.repo.takeoverSubmission({
    customerId: "customer-1",
    idempotencyKey: "commit-gate-key",
    observedLockToken: "worker-a-lock",
    newLockToken: "worker-b-lock",
    newAttemptRequestId: new Types.ObjectId(),
    now: TEST_NOW,
    leaseExpiresAt: new Date(TEST_NOW.getTime() + 60_000),
  });

  assert.equal(taken, null);
  assert.equal(stored.lockToken, "worker-a-lock");
  assert.equal(stored.attemptRequestId.toString(), attemptA.toString());
  assert.equal(stored.commitToken, "worker-a-lock");
});

test("a committing worker's inserted request is reconciled when completion was missed", async () => {
  const fake = createFakeRepository();
  const { area, category } = seedCatalog(fake.state);
  const input = makeValidRequestInput(String(area._id), String(category._id));
  const { services } = createTestServices(fake);
  const preview = await services.preview(makeCustomer(), input);

  const originalCompleteSubmission = fake.repo.completeSubmission;
  fake.repo.completeSubmission = async () => false;
  const created = await services.createRequest(
    makeCustomer(),
    { ...input, reviewToken: preview.reviewToken },
    "missed-completion-key",
  );
  fake.repo.completeSubmission = originalCompleteSubmission;

  const stored = fake.state.submissions.get(
    submissionKey("customer-1", "missed-completion-key"),
  );
  assert.ok(stored);
  assert.equal(stored.status, "PROCESSING");
  assert.equal(stored.commitToken, stored.lockToken);
  stored.leaseExpiresAt = new Date(TEST_NOW.getTime() - 1_000);

  const replay = await services.createRequest(
    makeCustomer(),
    { ...input, reviewToken: preview.reviewToken },
    "missed-completion-key",
  );
  assert.equal(replay.replayed, true);
  assert.equal(replay.request._id, created.request._id);
  assert.equal(fake.counters.nextRequestSequenceCalls, 1);
  assert.equal(fake.counters.createRequestCalls, 1);
  assert.equal(stored.status, "COMPLETED");
  assert.equal(stored.completedRequestId?.toString(), created.request._id);
});

test("concurrent counter allocations return unique monotonically increasing sequences", async () => {
  const fake = createFakeRepository();
  const sequences = await Promise.all(
    Array.from({ length: 25 }, () => fake.repo.nextRequestSequence("20261230")),
  );
  assert.deepEqual(
    [...sequences].sort((left, right) => left - right),
    Array.from({ length: 25 }, (_, index) => index + 1),
  );
  assert.equal(fake.state.counters.get("20261230"), 25);
});

test("concurrent submissions with the same idempotency key create at most one request", async () => {
  const fake = createFakeRepository();
  const { area, category } = seedCatalog(fake.state);
  const input = makeValidRequestInput(String(area._id), String(category._id));
  const { services } = createTestServices(fake);
  const preview = await services.preview(makeCustomer(), input);
  const body = { ...input, reviewToken: preview.reviewToken };

  const results = await Promise.allSettled([
    services.createRequest(makeCustomer(), body, "same-concurrent-key"),
    services.createRequest(makeCustomer(), body, "same-concurrent-key"),
  ]);

  const successes = results.filter(
    (result): result is PromiseFulfilledResult<Awaited<ReturnType<typeof services.createRequest>>> =>
      result.status === "fulfilled",
  );
  const failures = results.filter(
    (result): result is PromiseRejectedResult => result.status === "rejected",
  );
  assert.ok(successes.length >= 1);
  for (const failure of failures) {
    assert.ok(failure.reason instanceof AppError);
    assert.equal(failure.reason.statusCode, 409);
  }
  assert.equal(fake.state.requests.size, 1);
  assert.equal(fake.counters.nextRequestSequenceCalls, 1);
  assert.equal(
    successes[0].value.request._id,
    successes[successes.length - 1].value.request._id,
  );
});

test("concurrent submissions with different idempotency keys receive unique request numbers", async () => {
  const fake = createFakeRepository();
  const { area, category } = seedCatalog(fake.state);
  const input = makeValidRequestInput(String(area._id), String(category._id));
  const { services } = createTestServices(fake);
  const preview = await services.preview(makeCustomer(), input);
  const body = { ...input, reviewToken: preview.reviewToken };

  const [first, second] = await Promise.all([
    services.createRequest(makeCustomer(), body, "concurrent-key-a"),
    services.createRequest(makeCustomer(), body, "concurrent-key-b"),
  ]);

  const numbers = [first.request.requestNumber, second.request.requestNumber];
  assert.equal(new Set(numbers).size, 2);
  assert.deepEqual([...numbers].sort(), [
    "ECO-20261230-0001",
    "ECO-20261230-0002",
  ]);
  assert.equal(fake.state.requests.size, 2);
});

test("service dependencies allow custom secret and clock without changing behavior", async () => {
  const fake = createFakeRepository();
  const { area, category } = seedCatalog(fake.state);
  const input = makeValidRequestInput(String(area._id), String(category._id));
  const services = createCollectionRequestServices({
    repo: fake.repo,
    reviewTokenSecret: TEST_SECRET,
    now: () => TEST_NOW,
    sleep: async () => {},
  });
  const preview = await services.preview(makeCustomer(), input);
  assert.equal(preview.estimatedFee, 21);
  assert.ok(preview.reviewToken);
});
