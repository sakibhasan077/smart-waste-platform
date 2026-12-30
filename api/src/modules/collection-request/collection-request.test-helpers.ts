import { Types } from "mongoose";
import { DuplicateKeyError } from "./collection-request.repository.js";
import { createCollectionRequestServices } from "./collection-request.service.js";
import type {
  AdminRequestListFilter,
  AdminRequestListFindOptions,
  AuthenticatedCustomer,
  CategoryCatalogRecord,
  CollectionRequest,
  CollectionRequestRecord,
  CollectionRequestRepository,
  RequestSubmission,
  RequestSubmissionRecord,
  RequestSubmissionTakeoverInput,
  ReservationCompleteInput,
  ReservationFenceInput,
  ReservationReleaseInput,
  ServiceAreaCatalogRecord,
  WasteImageRecord,
} from "./collection-request.interface.js";

export const TEST_NOW = new Date("2026-12-30T06:00:00.000Z");
export const TEST_PICKUP_DATE = "2026-12-31";
export const TEST_SECRET = "test-review-token-secret";

export const makeObjectId = (hexSuffix: string): Types.ObjectId =>
  new Types.ObjectId(hexSuffix.padStart(24, "0"));

export const makeCustomer = (
  overrides: Partial<AuthenticatedCustomer> = {},
): AuthenticatedCustomer => ({
  id: "customer-1",
  role: "customer",
  name: "Rahim Uddin",
  email: "rahim@example.com",
  phoneNumber: "01712345678",
  ...overrides,
});

export const makeServiceArea = (
  overrides: Partial<ServiceAreaCatalogRecord> = {},
): ServiceAreaCatalogRecord => ({
  _id: makeObjectId("a1"),
  name: "Dhanmondi",
  cityOrDistrict: "Dhaka",
  isActive: true,
  ...overrides,
});

export const makeCategory = (
  overrides: Partial<CategoryCatalogRecord> = {},
): CategoryCatalogRecord => ({
  _id: makeObjectId("c1"),
  name: "Paper",
  pricePerKg: 10.5,
  isActive: true,
  ...overrides,
});

export const makeImage = (
  overrides: Partial<WasteImageRecord> = {},
): WasteImageRecord => ({
  _id: new Types.ObjectId(),
  ownerId: "customer-1",
  url: "https://i.ibb.co/example/paper.png",
  mimeType: "image/png",
  sizeBytes: 1234,
  status: "AVAILABLE",
  ...overrides,
});

export const makeValidRequestInput = (
  serviceAreaId: string,
  categoryId: string,
  overrides: Partial<{
    estimatedWeight: number;
    description: string;
    imageId: string;
    pickupAddress: string;
    preferredPickupDate: string;
    preferredTimeSlot: "MORNING" | "AFTERNOON" | "EVENING";
    additionalInstructions: string;
  }> = {},
) => ({
  serviceAreaId,
  items: [
    {
      categoryId,
      estimatedWeight: overrides.estimatedWeight ?? 2,
      ...(overrides.description !== undefined
        ? { description: overrides.description }
        : {}),
      ...(overrides.imageId !== undefined ? { imageId: overrides.imageId } : {}),
    },
  ],
  pickupAddress: overrides.pickupAddress ?? "House 12, Road 5, Dhanmondi",
  preferredPickupDate: overrides.preferredPickupDate ?? TEST_PICKUP_DATE,
  preferredTimeSlot: overrides.preferredTimeSlot ?? "MORNING",
  ...(overrides.additionalInstructions !== undefined
    ? { additionalInstructions: overrides.additionalInstructions }
    : {}),
});

const submissionKey = (customerId: string, idempotencyKey: string): string =>
  `${customerId}::${idempotencyKey}`;

const cloneRecord = <T extends { _id: Types.ObjectId }>(record: T): T => ({
  ...record,
  _id: new Types.ObjectId(String(record._id)),
});

export interface FakeRepositoryHooks {
  beforeFenceCheck?: (
    input: ReservationFenceInput,
  ) => Promise<void> | void;
  beforeCreateRequest?: (
    request: CollectionRequest & { _id: Types.ObjectId },
  ) => Promise<void> | void;
  beforeTakeover?: (
    input: RequestSubmissionTakeoverInput,
  ) => Promise<void> | void;
  beforeClaimInsertOwnership?: (
    input: ReservationFenceInput,
  ) => Promise<void> | void;
  requestNumberCollisions?: Set<string>;
}

export const createFakeRepository = () => {
  const state = {
    serviceAreas: new Map<string, ServiceAreaCatalogRecord>(),
    categories: new Map<string, CategoryCatalogRecord>(),
    images: new Map<string, WasteImageRecord>(),
    submissions: new Map<string, RequestSubmissionRecord>(),
    requests: new Map<string, CollectionRequestRecord>(),
    counters: new Map<string, number>(),
  };
  const counters = {
    findSubmissionCalls: 0,
    createSubmissionCalls: 0,
    takeoverSubmissionCalls: 0,
    fenceCheckCalls: 0,
    claimInsertOwnershipCalls: 0,
    completeSubmissionCalls: 0,
    releaseSubmissionCalls: 0,
    releaseImagesCalls: 0,
    claimImageCalls: 0,
    nextRequestSequenceCalls: 0,
    createRequestCalls: 0,
  };
  const hooks: FakeRepositoryHooks = {};

  const repo: CollectionRequestRepository = {
    findServiceAreaById: async (id) => {
      const area = state.serviceAreas.get(String(id));
      return area ? { ...area } : null;
    },

    findCategoriesByIds: async (ids) =>
      ids
        .map((id) => state.categories.get(String(id)))
        .filter((item): item is CategoryCatalogRecord => item !== undefined)
        .map((item) => ({ ...item })),

    findImagesByIds: async (ids) =>
      ids
        .map((id) => state.images.get(String(id)))
        .filter((item): item is WasteImageRecord => item !== undefined)
        .map(cloneRecord),

    claimImage: async ({ imageId, ownerId, requestId }) => {
      counters.claimImageCalls += 1;
      const image = state.images.get(String(imageId));
      if (!image || image.ownerId !== ownerId || image.status !== "AVAILABLE") {
        return null;
      }
      image.status = "CLAIMED";
      image.requestId = new Types.ObjectId(String(requestId));
      return cloneRecord(image);
    },

    releaseImagesByAttempt: async ({ ownerId, requestId }) => {
      counters.releaseImagesCalls += 1;
      let released = 0;
      for (const image of state.images.values()) {
        if (
          image.ownerId === ownerId &&
          image.status === "CLAIMED" &&
          image.requestId &&
          String(image.requestId) === String(requestId)
        ) {
          image.status = "AVAILABLE";
          delete image.requestId;
          released += 1;
        }
      }
      return released;
    },

    findSubmission: async (customerId, idempotencyKey) => {
      counters.findSubmissionCalls += 1;
      const submission = state.submissions.get(
        submissionKey(customerId, idempotencyKey),
      );
      return submission ? cloneRecord(submission) : null;
    },

    createSubmission: async (submission: RequestSubmission) => {
      counters.createSubmissionCalls += 1;
      const key = submissionKey(
        submission.customerId,
        submission.idempotencyKey,
      );
      if (state.submissions.has(key)) {
        throw new DuplicateKeyError("submission");
      }
      const now = new Date();
      const stored: RequestSubmissionRecord = {
        ...submission,
        _id: new Types.ObjectId(),
        attemptRequestId: new Types.ObjectId(String(submission.attemptRequestId)),
        createdAt: now,
        updatedAt: now,
      };
      state.submissions.set(key, stored);
      return cloneRecord(stored);
    },

    takeoverSubmission: async (input) => {
      counters.takeoverSubmissionCalls += 1;
      await hooks.beforeTakeover?.(input);
      const key = submissionKey(input.customerId, input.idempotencyKey);
      const existing = state.submissions.get(key);
      if (
        !existing ||
        existing.status !== "PROCESSING" ||
        existing.lockToken !== input.observedLockToken ||
        existing.commitToken !== undefined ||
        new Date(existing.leaseExpiresAt).getTime() > input.now.getTime()
      ) {
        return null;
      }
      existing.lockToken = input.newLockToken;
      existing.attemptRequestId = new Types.ObjectId(
        String(input.newAttemptRequestId),
      );
      existing.lockedAt = input.now;
      existing.leaseExpiresAt = input.leaseExpiresAt;
      existing.updatedAt = new Date();
      return cloneRecord(existing);
    },

    fenceCheck: async (input) => {
      counters.fenceCheckCalls += 1;
      await hooks.beforeFenceCheck?.(input);
      const existing = state.submissions.get(
        submissionKey(input.customerId, input.idempotencyKey),
      );
      if (
        !existing ||
        existing.status !== "PROCESSING" ||
        existing.lockToken !== input.lockToken ||
        new Date(existing.leaseExpiresAt).getTime() <= input.now.getTime()
      ) {
        return false;
      }
      existing.lastFenceCheckAt = input.now;
      return true;
    },

    claimInsertOwnership: async (input) => {
      counters.claimInsertOwnershipCalls += 1;
      await hooks.beforeClaimInsertOwnership?.(input);
      const existing = state.submissions.get(
        submissionKey(input.customerId, input.idempotencyKey),
      );
      if (
        !existing ||
        existing.status !== "PROCESSING" ||
        existing.lockToken !== input.lockToken ||
        new Date(existing.leaseExpiresAt).getTime() <= input.now.getTime() ||
        (existing.commitToken !== undefined &&
          existing.commitToken !== input.lockToken)
      ) {
        return false;
      }
      existing.commitToken = input.lockToken;
      existing.committedAt = input.now;
      return true;
    },

    completeSubmission: async (input: ReservationCompleteInput) => {
      counters.completeSubmissionCalls += 1;
      const existing = state.submissions.get(
        submissionKey(input.customerId, input.idempotencyKey),
      );
      if (
        !existing ||
        existing.status !== "PROCESSING" ||
        existing.lockToken !== input.lockToken ||
        (existing.commitToken !== undefined &&
          existing.commitToken !== input.lockToken)
      ) {
        return false;
      }
      existing.status = "COMPLETED";
      existing.completedRequestId = new Types.ObjectId(
        String(input.completedRequestId),
      );
      existing.updatedAt = new Date();
      return true;
    },

    releaseSubmission: async (input: ReservationReleaseInput) => {
      counters.releaseSubmissionCalls += 1;
      const key = submissionKey(input.customerId, input.idempotencyKey);
      const existing = state.submissions.get(key);
      if (
        !existing ||
        existing.status !== "PROCESSING" ||
        existing.lockToken !== input.lockToken ||
        (existing.commitToken !== undefined &&
          existing.commitToken !== input.lockToken)
      ) {
        return false;
      }
      state.submissions.delete(key);
      return true;
    },

    findRequestById: async (id) => {
      const request = state.requests.get(String(id));
      return request ? cloneRecord(request) : null;
    },

    findRequestByCustomerAndKey: async (customerId, idempotencyKey) => {
      for (const request of state.requests.values()) {
        if (
          request.customerId === customerId &&
          request.idempotencyKey === idempotencyKey
        ) {
          return cloneRecord(request);
        }
      }
      return null;
    },

    createRequest: async (
      request: CollectionRequest & { _id: Types.ObjectId },
    ) => {
      counters.createRequestCalls += 1;
      await hooks.beforeCreateRequest?.(request);
      if (hooks.requestNumberCollisions?.has(request.requestNumber)) {
        hooks.requestNumberCollisions.delete(request.requestNumber);
        throw new DuplicateKeyError("requestNumber");
      }
      for (const existing of state.requests.values()) {
        if (existing.requestNumber === request.requestNumber) {
          throw new DuplicateKeyError("requestNumber");
        }
        if (
          existing.customerId === request.customerId &&
          existing.idempotencyKey === request.idempotencyKey
        ) {
          throw new DuplicateKeyError("idempotency");
        }
      }
      const now = new Date();
      const stored: CollectionRequestRecord = {
        ...request,
        _id: new Types.ObjectId(String(request._id)),
        items: request.items.map((item) => ({ ...item })),
        customerSnapshot: { ...request.customerSnapshot },
        serviceAreaSnapshot: { ...request.serviceAreaSnapshot },
        createdAt: now,
        updatedAt: now,
      };
      state.requests.set(String(stored._id), stored);
      return cloneRecord(stored);
    },

    nextRequestSequence: async (dateKey) => {
      counters.nextRequestSequenceCalls += 1;
      const next = (state.counters.get(dateKey) ?? 0) + 1;
      state.counters.set(dateKey, next);
      return next;
    },

    listRequests: async (options: AdminRequestListFindOptions) => {
      const matches = [...state.requests.values()].filter((request) =>
        matchesFilter(request, options.filter),
      );
      matches.sort((left, right) => {
        const createdDiff =
          new Date(right.createdAt ?? 0).getTime() -
          new Date(left.createdAt ?? 0).getTime();
        if (createdDiff !== 0) {
          return createdDiff;
        }
        return String(right._id).localeCompare(String(left._id));
      });
      return matches
        .slice(options.skip, options.skip + options.limit)
        .map(cloneRecord);
    },

    countRequests: async (filter) =>
      [...state.requests.values()].filter((request) =>
        matchesFilter(request, filter),
      ).length,
  };

  return { repo, state, counters, hooks };
};

const matchesFilter = (
  request: CollectionRequestRecord,
  filter: AdminRequestListFilter,
): boolean => {
  if (filter.requestStatus && request.requestStatus !== filter.requestStatus) {
    return false;
  }
  if (filter.paymentStatus && request.paymentStatus !== filter.paymentStatus) {
    return false;
  }
  if (filter.$or) {
    const search = filter.$or[0];
    const pattern =
      "requestNumber" in search ? search.requestNumber.$regex : "";
    if (pattern) {
      const lowered = pattern.toLowerCase();
      const matchesNumber = request.requestNumber
        .toLowerCase()
        .includes(lowered);
      const matchesName = request.customerSnapshot.name
        .toLowerCase()
        .includes(lowered);
      if (!matchesNumber && !matchesName) {
        return false;
      }
    }
  }
  return true;
};

export const seedCatalog = (state: {
  serviceAreas: Map<string, ServiceAreaCatalogRecord>;
  categories: Map<string, CategoryCatalogRecord>;
}) => {
  const area = makeServiceArea();
  const category = makeCategory();
  state.serviceAreas.set(String(area._id), area);
  state.categories.set(String(category._id), category);
  return { area, category };
};

export const createTestServices = (
  fake: ReturnType<typeof createFakeRepository>,
  options: { initialNow?: Date } = {},
) => {
  let currentNow = options.initialNow ?? TEST_NOW;
  let lockCounter = 0;
  const services = createCollectionRequestServices({
    repo: fake.repo,
    reviewTokenSecret: TEST_SECRET,
    now: () => currentNow,
    generateLockToken: () => `lock-token-${(lockCounter += 1)}`,
    createAttemptRequestId: () => new Types.ObjectId(),
    sleep: async () => {},
    leaseDurationMs: 30_000,
    reviewTokenTtlMs: 30 * 60 * 1000,
  });
  return {
    services,
    getNow: (): Date => new Date(currentNow.getTime()),
    setNow: (date: Date): void => {
      currentNow = date;
    },
    advanceMs: (ms: number): void => {
      currentNow = new Date(currentNow.getTime() + ms);
    },
  };
};
