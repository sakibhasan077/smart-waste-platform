import { createHash, randomUUID } from "node:crypto";
import { Types } from "mongoose";
import env from "../../config/env.js";
import AppError from "../../errors/AppError.js";
import {
  CURRENCY,
  ERROR_CODES,
  IDEMPOTENCY_LEASE_MS,
  IDEMPOTENCY_POLL_ATTEMPTS,
  IDEMPOTENCY_POLL_DELAY_MS,
  INITIAL_PAYMENT_STATUS,
  INITIAL_REQUEST_STATUS,
  MAX_REQUEST_NUMBER_RETRIES,
  REVIEW_TOKEN_TTL_MS,
} from "./collection-request.constants.js";
import { addDecimals, roundDecimalToTwoDecimals } from "./collection-request.decimal.js";
import { getDhakaDateString } from "./collection-request.date.js";
import {
  toAdminCollectionRequestResponse,
  toAdminRequestSummary,
  toCollectionRequestResponse,
  toCustomerCollectionRequestResponse,
  toCustomerRequestSummary,
  toOperatorAssignmentDetailResponse,
  toOperatorAssignmentSummary,
} from "./collection-request.mapper.js";
import {
  deliverRequestNotificationOutbox,
} from "../notification/notification.service.js";
import {
  withOperatorLocks,
  type OperatorLockContext,
} from "../operator/operator-lifecycle.service.js";
import { formatRequestNumber } from "./collection-request.number.js";
import { calculateLineSubtotal } from "./collection-request.pricing.js";
import {
  DuplicateKeyError,
  createCollectionRequestRepository,
} from "./collection-request.repository.js";
import {
  signReviewToken,
  verifyReviewToken,
  type ReviewTokenItem,
  type ReviewTokenPayload,
} from "./collection-request.review-token.js";
import {
  escapeRegex,
  isRecord,
  isValidObjectIdString,
  normalizeAdminRequestListQuery,
  normalizeCreateRequestInput,
  normalizeCustomerRequestListQuery,
  normalizeIdempotencyKey,
  normalizeManagementOperatorId,
  normalizeManagementReason,
  normalizeOperatorAssignmentListQuery,
  normalizePreviewRequestInput,
} from "./collection-request.validation.js";
import type {
  AdminRequestListFilter,
  AdminRequestListResult,
  AuthenticatedCustomer,
  CategoryCatalogRecord,
  CollectionRequest,
  CollectionRequestRecord,
  CollectionRequestRepository,
  CreateRequestResult,
  CustomerSnapshot,
  NormalizedRequestInput,
  RequestItemSnapshot,
  RequestPreviewResult,
  RequestSubmission,
  RequestSubmissionRecord,
  ServiceAreaCatalogRecord,
  WasteImageRecord,
} from "./collection-request.interface.js";

const deriveReviewTokenSecret = (rawSecret: string): string =>
  createHash("sha256")
    .update(`eco-cycle:collection-request-review:v1:${rawSecret}`)
    .digest("hex");

const isSecureImageUrl = (value: string): boolean => {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password;
  } catch {
    return false;
  }
};

const isLeaseExpired = (
  submission: RequestSubmissionRecord,
  now: Date,
): boolean => new Date(submission.leaseExpiresAt).getTime() <= now.getTime();

const runRepository = async <T>(
  operation: () => Promise<T>,
  failureMessage: string,
): Promise<T> => {
  try {
    return await operation();
  } catch (error) {
    if (error instanceof AppError) {
      throw error;
    }
    throw new AppError(500, failureMessage, {
      code: ERROR_CODES.INTERNAL_ERROR,
    });
  }
};

const conflictError = (code: string, message: string): AppError =>
  new AppError(409, message, { code });

const reviewStaleError = (): AppError =>
  new AppError(409, "Request details or pricing changed; request a fresh review", {
    code: ERROR_CODES.REVIEW_STALE,
  });

const idempotencyConflictError = (): AppError =>
  conflictError(
    ERROR_CODES.IDEMPOTENCY_CONFLICT,
    "Idempotency-Key was already used with different request details",
  );

const requestInProgressError = (): AppError =>
  conflictError(
    ERROR_CODES.REQUEST_IN_PROGRESS,
    "A request with this idempotency key is currently being processed",
  );

const buildCustomerSnapshot = (
  customer: AuthenticatedCustomer,
): CustomerSnapshot => {
  const customerId = typeof customer?.id === "string" ? customer.id.trim() : "";
  if (!customerId) {
    throw new AppError(401, "Authentication required", {
      code: ERROR_CODES.AUTH_REQUIRED,
    });
  }
  const name = typeof customer.name === "string" ? customer.name.trim() : "";
  const email =
    typeof customer.email === "string" ? customer.email.trim() : "";
  if (!name || !email) {
    throw new AppError(
      403,
      "Verified customer profile is incomplete; name and email are required",
      { code: ERROR_CODES.CUSTOMER_PROFILE_INCOMPLETE },
    );
  }
  const phoneNumber =
    typeof customer.phoneNumber === "string"
      ? customer.phoneNumber.trim()
      : "";
  return {
    name,
    email,
    ...(phoneNumber ? { phoneNumber } : {}),
  };
};

const requireCustomerId = (customer: AuthenticatedCustomer): string => {
  const customerId = typeof customer?.id === "string" ? customer.id.trim() : "";
  if (!customerId) {
    throw new AppError(401, "Authentication required", {
      code: ERROR_CODES.AUTH_REQUIRED,
    });
  }
  return customerId;
};

export const computeRequestFingerprint = (
  input: NormalizedRequestInput,
): string => {
  const canonical = {
    serviceAreaId: input.serviceAreaId,
    items: input.items.map((item) => ({
      categoryId: item.categoryId,
      estimatedWeight: item.estimatedWeight,
      description: item.description ?? null,
      imageId: item.imageId ?? null,
    })),
    pickupAddress: input.pickupAddress,
    preferredPickupDate: input.preferredPickupDate,
    preferredTimeSlot: input.preferredTimeSlot,
    additionalInstructions: input.additionalInstructions ?? null,
  };
  return createHash("sha256").update(JSON.stringify(canonical)).digest("hex");
};

export interface CollectionRequestServiceDependencies {
  repo: CollectionRequestRepository;
  operatorDirectory?: {
    getUser: (
      headers: Headers,
      operatorId: string,
    ) => Promise<{ id: string; role?: string; banned?: boolean } | null>;
  };
  withOperatorLocks?: <T>(
    operatorIds: string[],
    operation: (context: OperatorLockContext) => Promise<T>,
  ) => Promise<T>;
  deliverOutbox?: (requestId: string) => Promise<number>;
  reviewTokenSecret?: string;
  now?: () => Date;
  generateLockToken?: () => string;
  createAttemptRequestId?: () => Types.ObjectId;
  sleep?: (ms: number) => Promise<void>;
  leaseDurationMs?: number;
  reviewTokenTtlMs?: number;
}

interface WorkerReservation {
  customerId: string;
  idempotencyKey: string;
  lockToken: string;
  attemptRequestId: Types.ObjectId;
}

type AcquireReservationResult =
  | { type: "worker"; worker: WorkerReservation }
  | { type: "replay"; request: CollectionRequestRecord };

export const createCollectionRequestServices = (
  dependencies: CollectionRequestServiceDependencies,
) => {
  const repo = dependencies.repo;
  const runWithOperatorLocks =
    dependencies.withOperatorLocks ??
    ((operatorIds, operation) => withOperatorLocks(operatorIds, operation));
  const deliverOutbox =
    dependencies.deliverOutbox ?? deliverRequestNotificationOutbox;
  const reviewTokenSecret =
    dependencies.reviewTokenSecret ??
    deriveReviewTokenSecret(env.BETTER_AUTH_SECRET);
  const nowProvider = dependencies.now ?? (() => new Date());
  const generateLockToken = dependencies.generateLockToken ?? (() => randomUUID());
  const createAttemptRequestId =
    dependencies.createAttemptRequestId ?? (() => new Types.ObjectId());
  const sleep =
    dependencies.sleep ??
    ((ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms)));
  const leaseDurationMs = dependencies.leaseDurationMs ?? IDEMPOTENCY_LEASE_MS;
  const reviewTokenTtlMs = dependencies.reviewTokenTtlMs ?? REVIEW_TOKEN_TTL_MS;

  const clock = (): Date => new Date(nowProvider().getTime());

  const loadImagesForInput = async (
    customerId: string,
    input: NormalizedRequestInput,
  ): Promise<Map<string, WasteImageRecord>> => {
    const imageIds = input.items
      .map((item) => item.imageId)
      .filter((value): value is string => value !== undefined);
    const imageMap = new Map<string, WasteImageRecord>();
    if (imageIds.length === 0) {
      return imageMap;
    }

    const images = await runRepository(
      () => repo.findImagesByIds(imageIds),
      "Failed to retrieve uploaded images",
    );
    for (const image of images) {
      imageMap.set(String(image._id), image);
    }

    for (const item of input.items) {
      if (!item.imageId) {
        continue;
      }
      const image = imageMap.get(item.imageId);
      if (!image || image.ownerId !== customerId) {
        throw new AppError(400, "Image is invalid or unavailable", {
          code: ERROR_CODES.IMAGE_INVALID,
        });
      }
      if (!isSecureImageUrl(image.url)) {
        throw new AppError(400, "Image URL must be a valid HTTPS URL", {
          code: ERROR_CODES.IMAGE_INVALID,
        });
      }
      if (image.status !== "AVAILABLE") {
        throw conflictError(
          ERROR_CODES.IMAGE_UNAVAILABLE,
          "Image has already been used by another request",
        );
      }
    }

    return imageMap;
  };

  const loadLiveCatalog = async (
    input: NormalizedRequestInput,
  ): Promise<{
    serviceArea: ServiceAreaCatalogRecord;
    categoryMap: Map<string, CategoryCatalogRecord>;
  }> => {
    const serviceArea = await runRepository(
      () => repo.findServiceAreaById(input.serviceAreaId),
      "Failed to retrieve service area",
    );
    if (!serviceArea) {
      throw new AppError(404, "Service area not found", {
        code: ERROR_CODES.SERVICE_AREA_NOT_FOUND,
      });
    }
    if (!serviceArea.isActive) {
      throw conflictError(
        ERROR_CODES.SERVICE_AREA_INACTIVE,
        "Service area is inactive",
      );
    }

    const categoryIds = input.items.map((item) => item.categoryId);
    const categories = await runRepository(
      () => repo.findCategoriesByIds(categoryIds),
      "Failed to retrieve categories",
    );
    const categoryMap = new Map<string, CategoryCatalogRecord>();
    for (const category of categories) {
      categoryMap.set(String(category._id), category);
    }

    for (const categoryId of categoryIds) {
      const category = categoryMap.get(categoryId);
      if (!category) {
        throw new AppError(404, "Category not found", {
          code: ERROR_CODES.CATEGORY_NOT_FOUND,
        });
      }
      if (!category.isActive) {
        throw conflictError(
          ERROR_CODES.CATEGORY_INACTIVE,
          "Category is inactive",
        );
      }
    }

    return { serviceArea, categoryMap };
  };

  const buildItems = (
    input: NormalizedRequestInput,
    categoryMap: Map<string, CategoryCatalogRecord>,
    imageMap: Map<string, WasteImageRecord>,
  ): { items: RequestItemSnapshot[]; estimatedFee: number } => {
    const items: RequestItemSnapshot[] = input.items.map((item) => {
      const category = categoryMap.get(item.categoryId);
      if (!category) {
        throw new AppError(404, "Category not found", {
          code: ERROR_CODES.CATEGORY_NOT_FOUND,
        });
      }
      const image = item.imageId ? imageMap.get(item.imageId) : undefined;
      return {
        categoryId: item.categoryId,
        categoryName: category.name,
        pricePerKg: category.pricePerKg,
        estimatedWeight: item.estimatedWeight,
        lineSubtotal: calculateLineSubtotal(
          category.pricePerKg,
          item.estimatedWeight,
        ),
        ...(item.description !== undefined
          ? { description: item.description }
          : {}),
        ...(item.imageId && image
          ? { imageId: item.imageId, imageUrl: image.url }
          : {}),
      };
    });
    const estimatedFee = roundDecimalToTwoDecimals(
      addDecimals(items.map((item) => item.lineSubtotal)),
    );
    return { items, estimatedFee };
  };

  const preview = async (
    customer: AuthenticatedCustomer,
    rawInput: unknown,
  ): Promise<RequestPreviewResult> => {
    const customerId = requireCustomerId(customer);
    const now = clock();
    const input = normalizePreviewRequestInput(rawInput, now);
    const { serviceArea, categoryMap } = await loadLiveCatalog(input);
    const imageMap = await loadImagesForInput(customerId, input);
    const { items, estimatedFee } = buildItems(input, categoryMap, imageMap);
    const serviceAreaSnapshot = {
      _id: String(serviceArea._id),
      name: serviceArea.name,
      cityOrDistrict: serviceArea.cityOrDistrict,
    };

    const { token, expiresAt } = signReviewToken(
      {
        serviceArea: serviceAreaSnapshot,
        items,
        pickupAddress: input.pickupAddress,
        preferredPickupDate: input.preferredPickupDate,
        preferredTimeSlot: input.preferredTimeSlot,
        ...(input.additionalInstructions !== undefined
          ? { additionalInstructions: input.additionalInstructions }
          : {}),
        estimatedFee,
        currency: CURRENCY,
      },
      {
        secret: reviewTokenSecret,
        customerId,
        now,
        ttlMs: reviewTokenTtlMs,
      },
    );

    return {
      serviceArea: serviceAreaSnapshot,
      items,
      pickupAddress: input.pickupAddress,
      preferredPickupDate: input.preferredPickupDate,
      preferredTimeSlot: input.preferredTimeSlot,
      ...(input.additionalInstructions !== undefined
        ? { additionalInstructions: input.additionalInstructions }
        : {}),
      estimatedFee,
      currency: CURRENCY,
      reviewToken: token,
      reviewExpiresAt: expiresAt.toISOString(),
    };
  };

  const resolveCompletedRequest = async (
    submission: RequestSubmissionRecord,
  ): Promise<CollectionRequestRecord> => {
    let request: CollectionRequestRecord | null = null;
    if (submission.completedRequestId) {
      request = await runRepository(
        () => repo.findRequestById(submission.completedRequestId as Types.ObjectId),
        "Failed to retrieve completed request",
      );
    }
    if (!request) {
      request = await runRepository(
        () =>
          repo.findRequestByCustomerAndKey(
            submission.customerId,
            submission.idempotencyKey,
          ),
        "Failed to retrieve completed request",
      );
    }
    if (!request) {
      throw new AppError(
        500,
        "Completed submission is missing its collection request",
        { code: ERROR_CODES.INTERNAL_ERROR },
      );
    }
    return request;
  };

  const acquireReservation = async (
    customerId: string,
    idempotencyKey: string,
    fingerprint: string,
  ): Promise<AcquireReservationResult> => {
    for (let iteration = 0; iteration < 8; iteration += 1) {
      const existing = await runRepository(
        () => repo.findSubmission(customerId, idempotencyKey),
        "Failed to read submission state",
      );

      if (!existing) {
        const createdAt = clock();
        const candidate: RequestSubmission = {
          customerId,
          idempotencyKey,
          fingerprint,
          status: "PROCESSING",
          lockToken: generateLockToken(),
          attemptRequestId: createAttemptRequestId(),
          lockedAt: createdAt,
          leaseExpiresAt: new Date(createdAt.getTime() + leaseDurationMs),
        };
        try {
          await repo.createSubmission(candidate);
          return {
            type: "worker",
            worker: {
              customerId,
              idempotencyKey,
              lockToken: candidate.lockToken,
              attemptRequestId: candidate.attemptRequestId,
            },
          };
        } catch (error) {
          if (error instanceof DuplicateKeyError && error.kind === "submission") {
            continue;
          }
          if (error instanceof AppError) {
            throw error;
          }
          throw new AppError(500, "Failed to create submission reservation", {
            code: ERROR_CODES.INTERNAL_ERROR,
          });
        }
      }

      if (existing.fingerprint !== fingerprint) {
        throw idempotencyConflictError();
      }
      if (existing.status === "COMPLETED") {
        return {
          type: "replay",
          request: await resolveCompletedRequest(existing),
        };
      }

      let current = existing;
      if (!isLeaseExpired(current, clock())) {
        let missing = false;
        let completed: CollectionRequestRecord | null = null;
        for (let poll = 0; poll < IDEMPOTENCY_POLL_ATTEMPTS; poll += 1) {
          await sleep(IDEMPOTENCY_POLL_DELAY_MS);
          const refreshed = await runRepository(
            () => repo.findSubmission(customerId, idempotencyKey),
            "Failed to read submission state",
          );
          if (!refreshed) {
            missing = true;
            break;
          }
          if (refreshed.fingerprint !== fingerprint) {
            throw idempotencyConflictError();
          }
          if (refreshed.status === "COMPLETED") {
            completed = await resolveCompletedRequest(refreshed);
            break;
          }
          current = refreshed;
          if (isLeaseExpired(refreshed, clock())) {
            break;
          }
        }
        if (missing) {
          continue;
        }
        if (completed) {
          return { type: "replay", request: completed };
        }
        if (!isLeaseExpired(current, clock())) {
          throw requestInProgressError();
        }
      }

      const takeoverAt = clock();
      const newLockToken = generateLockToken();
      const newAttemptRequestId = createAttemptRequestId();
      const taken = await runRepository(
        () =>
          repo.takeoverSubmission({
            customerId,
            idempotencyKey,
            observedLockToken: current.lockToken,
            newLockToken,
            newAttemptRequestId,
            now: takeoverAt,
            leaseExpiresAt: new Date(takeoverAt.getTime() + leaseDurationMs),
          }),
        "Failed to acquire submission lease",
      );
      if (!taken) {
        const committedRequest = await runRepository(
          () => repo.findRequestById(current.attemptRequestId),
          "Failed to reconcile submitting attempt",
        );
        if (committedRequest) {
          try {
            await repo.completeSubmission({
              customerId,
              idempotencyKey,
              lockToken: current.lockToken,
              completedRequestId: committedRequest._id,
            });
          } catch {
            // A later replay can reconcile the completed reservation.
          }
          return { type: "replay", request: committedRequest };
        }
        continue;
      }

      // Reconcile if the previous attempt already inserted its request.
      const previousRequest = await runRepository(
        () => repo.findRequestById(current.attemptRequestId),
        "Failed to reconcile previous submission attempt",
      );
      if (previousRequest) {
        try {
          await repo.completeSubmission({
            customerId,
            idempotencyKey,
            lockToken: newLockToken,
            completedRequestId: previousRequest._id,
          });
        } catch {
          // A later replay can reconcile the completed reservation.
        }
        return { type: "replay", request: previousRequest };
      }

      // Release only images owned by the previous attempt's preallocated request ID.
      await runRepository(
        () =>
          repo.releaseImagesByAttempt({
            ownerId: customerId,
            requestId: current.attemptRequestId,
          }),
        "Failed to release previous attempt images",
      );

      return {
        type: "worker",
        worker: {
          customerId,
          idempotencyKey,
          lockToken: newLockToken,
          attemptRequestId: newAttemptRequestId,
        },
      };
    }

    throw requestInProgressError();
  };

  const payloadMatchesInput = (
    payload: ReviewTokenPayload,
    input: NormalizedRequestInput,
  ): boolean => {
    if (payload.serviceArea._id !== input.serviceAreaId) {
      return false;
    }
    if (payload.pickupAddress !== input.pickupAddress) {
      return false;
    }
    if (payload.preferredPickupDate !== input.preferredPickupDate) {
      return false;
    }
    if (payload.preferredTimeSlot !== input.preferredTimeSlot) {
      return false;
    }
    if (
      (payload.additionalInstructions ?? "") !==
      (input.additionalInstructions ?? "")
    ) {
      return false;
    }
    if (payload.items.length !== input.items.length) {
      return false;
    }
    const payloadItems = [...payload.items].sort((left, right) =>
      left.categoryId.localeCompare(right.categoryId),
    );
    for (let index = 0; index < input.items.length; index += 1) {
      const inputItem = input.items[index];
      const payloadItem = payloadItems[index];
      if (
        inputItem.categoryId !== payloadItem.categoryId ||
        inputItem.estimatedWeight !== payloadItem.estimatedWeight ||
        (inputItem.description ?? "") !== (payloadItem.description ?? "") ||
        (inputItem.imageId ?? "") !== (payloadItem.imageId ?? "")
      ) {
        return false;
      }
    }
    return true;
  };

  const validateReviewedRequest = async (
    customerId: string,
    input: NormalizedRequestInput,
    reviewToken: unknown,
  ): Promise<{
    items: RequestItemSnapshot[];
    estimatedFee: number;
    serviceArea: ServiceAreaCatalogRecord;
    reviewedImageIds: string[];
  }> => {
    const validationNow = clock();
    const payload = verifyReviewToken(reviewToken, {
      secret: reviewTokenSecret,
      customerId,
      now: validationNow,
    });

    if (!payloadMatchesInput(payload, input)) {
      throw reviewStaleError();
    }

    const { serviceArea, categoryMap } = await loadLiveCatalog(input);
    if (
      serviceArea.name !== payload.serviceArea.name ||
      serviceArea.cityOrDistrict !== payload.serviceArea.cityOrDistrict
    ) {
      throw reviewStaleError();
    }

    const payloadItemsByCategory = new Map<string, ReviewTokenItem>();
    for (const payloadItem of payload.items) {
      payloadItemsByCategory.set(payloadItem.categoryId, payloadItem);
    }

    const imageMap = await loadImagesForInput(customerId, input);
    const items: RequestItemSnapshot[] = [];

    for (const item of input.items) {
      const category = categoryMap.get(item.categoryId);
      const payloadItem = payloadItemsByCategory.get(item.categoryId);
      if (!category) {
        throw new AppError(404, "Category not found", {
          code: ERROR_CODES.CATEGORY_NOT_FOUND,
        });
      }
      if (!category.isActive) {
        throw conflictError(
          ERROR_CODES.CATEGORY_INACTIVE,
          "Category is inactive",
        );
      }
      if (!payloadItem) {
        throw reviewStaleError();
      }
      if (
        category.name !== payloadItem.categoryName ||
        category.pricePerKg !== payloadItem.pricePerKg
      ) {
        throw reviewStaleError();
      }
      const lineSubtotal = calculateLineSubtotal(
        category.pricePerKg,
        item.estimatedWeight,
      );
      if (lineSubtotal !== payloadItem.lineSubtotal) {
        throw reviewStaleError();
      }

      let imageUrl: string | undefined;
      if (item.imageId) {
        const image = imageMap.get(item.imageId);
        if (!image) {
          throw new AppError(400, "Image is invalid or unavailable", {
            code: ERROR_CODES.IMAGE_INVALID,
          });
        }
        if (
          payloadItem.imageId !== item.imageId ||
          payloadItem.imageUrl !== image.url
        ) {
          throw reviewStaleError();
        }
        imageUrl = image.url;
      } else if (payloadItem.imageId !== undefined) {
        throw reviewStaleError();
      }

      items.push({
        categoryId: item.categoryId,
        categoryName: category.name,
        pricePerKg: category.pricePerKg,
        estimatedWeight: item.estimatedWeight,
        lineSubtotal,
        ...(item.description !== undefined
          ? { description: item.description }
          : {}),
        ...(item.imageId && imageUrl
          ? { imageId: item.imageId, imageUrl }
          : {}),
      });
    }

    const estimatedFee = roundDecimalToTwoDecimals(
      addDecimals(items.map((item) => item.lineSubtotal)),
    );
    if (estimatedFee !== payload.estimatedFee) {
      throw reviewStaleError();
    }

    return {
      items,
      estimatedFee,
      serviceArea,
      reviewedImageIds: items
        .map((item) => item.imageId)
        .filter((value): value is string => value !== undefined),
    };
  };

  const createRequest = async (
    customer: AuthenticatedCustomer,
    rawInput: unknown,
    rawIdempotencyKey: unknown,
  ): Promise<CreateRequestResult> => {
    const startNow = clock();
    const idempotencyKey = normalizeIdempotencyKey(rawIdempotencyKey);
    const { input, reviewToken } = normalizeCreateRequestInput(
      rawInput,
      startNow,
    );
    const customerSnapshot = buildCustomerSnapshot(customer);
    const customerId = customer.id.trim();
    const fingerprint = computeRequestFingerprint(input);

    const reservation = await acquireReservation(
      customerId,
      idempotencyKey,
      fingerprint,
    );
    if (reservation.type === "replay") {
      return {
        request: toCollectionRequestResponse(reservation.request),
        replayed: true,
      };
    }

    const worker = reservation.worker;
    let imagesClaimed = false;

    const releaseOwnAttemptImages = async (): Promise<void> => {
      try {
        await repo.releaseImagesByAttempt({
          ownerId: customerId,
          requestId: worker.attemptRequestId,
        });
      } catch {
        // Best-effort cleanup; scoped strictly to this attempt.
      }
    };

    const releaseOwnReservation = async (): Promise<void> => {
      try {
        await repo.releaseSubmission({
          customerId,
          idempotencyKey,
          lockToken: worker.lockToken,
        });
      } catch {
        // Conditional on this worker's lock token; never touches newer leases.
      }
    };

    const ensureFence = async (): Promise<void> => {
      const fenceNow = clock();
      const stillOwned = await runRepository(
        () =>
          repo.fenceCheck({
            customerId,
            idempotencyKey,
            lockToken: worker.lockToken,
            now: fenceNow,
          }),
        "Failed to verify submission lease",
      );
      if (!stillOwned) {
        throw requestInProgressError();
      }
    };

    const claimInsertOwnership = async (): Promise<void> => {
      const claimNow = clock();
      const claimed = await runRepository(
        () =>
          repo.claimInsertOwnership({
            customerId,
            idempotencyKey,
            lockToken: worker.lockToken,
            now: claimNow,
          }),
        "Failed to claim submission insert ownership",
      );
      if (!claimed) {
        throw requestInProgressError();
      }
    };

    try {
      const reviewed = await validateReviewedRequest(
        customerId,
        input,
        reviewToken,
      );

      // Claim images atomically under this attempt's preallocated request ID.
      for (const imageId of reviewed.reviewedImageIds) {
        const claimed = await runRepository(
          () =>
            repo.claimImage({
              imageId,
              ownerId: customerId,
              requestId: worker.attemptRequestId,
            }),
          "Failed to claim uploaded image",
        );
        if (!claimed) {
          throw conflictError(
            ERROR_CODES.IMAGE_UNAVAILABLE,
            "Image has already been used by another request",
          );
        }
        imagesClaimed = true;
      }

      // Fence check immediately after claiming images.
      if (reviewed.reviewedImageIds.length > 0) {
        await ensureFence();
      }

      const requestBase: Omit<CollectionRequest, "requestNumber"> = {
        customerId,
        customerSnapshot,
        serviceAreaId: String(reviewed.serviceArea._id),
        serviceAreaSnapshot: {
          name: reviewed.serviceArea.name,
          cityOrDistrict: reviewed.serviceArea.cityOrDistrict,
        },
        items: reviewed.items,
        pickupAddress: input.pickupAddress,
        preferredPickupDate: input.preferredPickupDate,
        preferredTimeSlot: input.preferredTimeSlot,
        ...(input.additionalInstructions !== undefined
          ? { additionalInstructions: input.additionalInstructions }
          : {}),
        requestStatus: INITIAL_REQUEST_STATUS,
        paymentStatus: INITIAL_PAYMENT_STATUS,
        estimatedFee: reviewed.estimatedFee,
        currency: CURRENCY,
        idempotencyKey,
      };

      const dhakaDate = getDhakaDateString(clock());
      let inserted: CollectionRequestRecord | null = null;

      for (
        let attempt = 0;
        attempt < MAX_REQUEST_NUMBER_RETRIES;
        attempt += 1
      ) {
        // 1. Verify this worker still owns the active lease.
        await ensureFence();

        // 2. Atomically claim insert ownership using the exact current
        // lockToken. Once claimed, takeoverSubmission refuses to rotate this
        // reservation, so ownership cannot be lost before insert. Re-claiming
        // on duplicate request-number retries is idempotent while this worker
        // still holds the same lockToken.
        await claimInsertOwnership();

        // 3. Only after commit ownership is established, allocate a sequence.
        const sequence = await runRepository(
          () => repo.nextRequestSequence(dhakaDate.replace(/-/g, "")),
          "Failed to allocate request number",
        );
        const requestNumber = formatRequestNumber(dhakaDate, sequence);

        // 4. Insert under this attempt's preallocated request ID.
        try {
          inserted = await repo.createRequest({
            _id: worker.attemptRequestId,
            ...requestBase,
            requestNumber,
          });
          break;
        } catch (error) {
          if (
            error instanceof DuplicateKeyError &&
            error.kind === "requestNumber"
          ) {
            continue;
          }
          if (
            error instanceof DuplicateKeyError &&
            error.kind === "idempotency"
          ) {
            const existingRequest = await runRepository(
              () =>
                repo.findRequestByCustomerAndKey(customerId, idempotencyKey),
              "Failed to reconcile duplicate submission",
            );
            if (!existingRequest) {
              throw new AppError(
                500,
                "Failed to reconcile duplicate submission",
                { code: ERROR_CODES.INTERNAL_ERROR },
              );
            }
            if (imagesClaimed) {
              await releaseOwnAttemptImages();
              imagesClaimed = false;
            }
            try {
              await repo.completeSubmission({
                customerId,
                idempotencyKey,
                lockToken: worker.lockToken,
                completedRequestId: existingRequest._id,
              });
            } catch {
              // Existing request still provides an idempotent replay.
            }
            return {
              request: toCollectionRequestResponse(existingRequest),
              replayed: true,
            };
          }
          if (error instanceof AppError) {
            throw error;
          }
          throw new AppError(500, "Failed to create collection request", {
            code: ERROR_CODES.INTERNAL_ERROR,
          });
        }
      }

      if (!inserted) {
        throw new AppError(
          500,
          "Unable to allocate a unique request number",
          { code: ERROR_CODES.REQUEST_NUMBER_ALLOCATION_FAILED },
        );
      }

      // Images now belong to the inserted request; do not release them on errors.
      imagesClaimed = false;

      try {
        await repo.completeSubmission({
          customerId,
          idempotencyKey,
          lockToken: worker.lockToken,
          completedRequestId: inserted._id,
        });
      } catch {
        // Completion failure leaves a unique idempotency key for replay/reconciliation.
      }

      return {
        request: toCollectionRequestResponse(inserted),
        replayed: false,
      };
    } catch (error) {
      if (imagesClaimed) {
        await releaseOwnAttemptImages();
      }
      await releaseOwnReservation();
      throw error;
    }
  };

  const listAdminRequests = async (
    rawQuery: unknown,
  ): Promise<AdminRequestListResult> => {
    const query = normalizeAdminRequestListQuery(rawQuery);
    const filter: AdminRequestListFilter = {};
    if (query.requestStatus) {
      filter.requestStatus = query.requestStatus;
    }
    if (query.paymentStatus) {
      filter.paymentStatus = query.paymentStatus;
    }
    if (query.search) {
      const pattern = escapeRegex(query.search);
      filter.$or = [
        { requestNumber: { $regex: pattern, $options: "i" } },
        { "customerSnapshot.name": { $regex: pattern, $options: "i" } },
      ];
    }

    const [requests, total] = await runRepository(
      () =>
        Promise.all([
          repo.listRequests({
            filter,
            sort: { createdAt: -1, _id: -1 },
            skip: (query.page - 1) * query.limit,
            limit: query.limit,
          }),
          repo.countRequests(filter),
        ]),
      "Failed to retrieve collection requests",
    );

    if (!Array.isArray(requests) || !Number.isSafeInteger(total) || total < 0) {
      throw new AppError(500, "Failed to retrieve collection requests", {
        code: ERROR_CODES.INTERNAL_ERROR,
      });
    }

    return {
      requests: requests.map(toAdminRequestSummary),
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: total === 0 ? 0 : Math.ceil(total / query.limit),
      },
    };
  };

  const getAdminRequest = async (
    requestId: string,
  ): Promise<ReturnType<typeof toAdminCollectionRequestResponse>> => {
    if (!isValidObjectIdString(requestId)) {
      throw new AppError(400, "Invalid request ID", {
        code: ERROR_CODES.VALIDATION_ERROR,
      });
    }
    const request = await runRepository(
      () => repo.findRequestById(requestId),
      "Failed to retrieve collection request",
    );
    if (!request) {
      throw new AppError(404, "Collection request not found", {
        code: ERROR_CODES.REQUEST_NOT_FOUND,
      });
    }
    return toAdminCollectionRequestResponse(request);
  };

  const listCustomerRequests = async (
    customerId: string,
    rawQuery: unknown,
  ) => {
    const query = normalizeCustomerRequestListQuery(rawQuery);
    const filter = {
      customerId,
      ...(query.requestStatus ? { requestStatus: query.requestStatus } : {}),
      ...(query.search
        ? { requestNumber: { $regex: escapeRegex(query.search), $options: "i" as const } }
        : {}),
    };

    const [requests, total] = await runRepository(
      () =>
        Promise.all([
          repo.listCustomerRequests({
            filter,
            skip: (query.page - 1) * query.limit,
            limit: query.limit,
          }),
          repo.countCustomerRequests(filter),
        ]),
      "Failed to retrieve collection requests",
    );

    if (!Array.isArray(requests) || !Number.isSafeInteger(total) || total < 0) {
      throw new AppError(500, "Failed to retrieve collection requests", {
        code: ERROR_CODES.INTERNAL_ERROR,
      });
    }

    return {
      requests: requests.map(toCustomerRequestSummary),
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: total === 0 ? 0 : Math.ceil(total / query.limit),
      },
    };
  };

  const getCustomerRequest = async (customerId: string, requestId: string) => {
    if (!isValidObjectIdString(requestId)) {
      throw new AppError(400, "Invalid request ID", {
        code: ERROR_CODES.VALIDATION_ERROR,
      });
    }
    const request = await runRepository(
      () => repo.findRequestByIdForCustomer(requestId, customerId),
      "Failed to retrieve collection request",
    );
    if (!request) {
      throw new AppError(404, "Collection request not found", {
        code: ERROR_CODES.REQUEST_NOT_FOUND,
      });
    }
    return toCustomerCollectionRequestResponse(request);
  };

  const listOperatorAssignments = async (
    operatorId: string,
    rawQuery: unknown,
  ) => {
    const query = normalizeOperatorAssignmentListQuery(rawQuery);
    const filter = {
      operatorId,
      ...(query.requestStatus ? { requestStatus: query.requestStatus } : {}),
      ...(query.search
        ? { requestNumber: { $regex: escapeRegex(query.search), $options: "i" as const } }
        : {}),
    };

    const [requests, total] = await runRepository(
      () =>
        Promise.all([
          repo.listOperatorAssignments({
            filter,
            skip: (query.page - 1) * query.limit,
            limit: query.limit,
          }),
          repo.countOperatorAssignments(filter),
        ]),
      "Failed to retrieve collection requests",
    );

    if (!Array.isArray(requests) || !Number.isSafeInteger(total) || total < 0) {
      throw new AppError(500, "Failed to retrieve collection requests", {
        code: ERROR_CODES.INTERNAL_ERROR,
      });
    }

    return {
      requests: requests.map(toOperatorAssignmentSummary),
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: total === 0 ? 0 : Math.ceil(total / query.limit),
      },
    };
  };

  const getOperatorAssignment = async (
    operatorId: string,
    requestId: string,
  ) => {
    if (!isValidObjectIdString(requestId)) {
      throw new AppError(400, "Invalid request ID", {
        code: ERROR_CODES.VALIDATION_ERROR,
      });
    }
    const request = await runRepository(
      () => repo.findRequestByIdForOperator(requestId, operatorId),
      "Failed to retrieve collection request",
    );
    if (!request) {
      throw new AppError(404, "Collection request not found", {
        code: ERROR_CODES.REQUEST_NOT_FOUND,
      });
    }
    return toOperatorAssignmentDetailResponse(request);
  };

  const ensureActiveOperator = async (
    headers: Headers,
    rawOperatorId: unknown,
  ): Promise<string> => {
    const operatorId = normalizeManagementOperatorId(rawOperatorId);
    const operatorDirectory =
      dependencies.operatorDirectory ??
      (await import("../operator/operator.auth-instance.js")).operatorAuthGateway;
    let operator: Awaited<ReturnType<typeof operatorDirectory.getUser>>;
    try {
      operator = await operatorDirectory.getUser(headers, operatorId);
    } catch {
      throw new AppError(503, "Operator status verification unavailable", {
        code: ERROR_CODES.INTERNAL_ERROR,
      });
    }
    if (!operator || operator.role !== "operator") {
      throw new AppError(404, "Operator not found", {
        code: ERROR_CODES.OPERATOR_NOT_FOUND,
      });
    }
    if (operator.banned !== false) {
      throw new AppError(409, "Operator is inactive", {
        code: ERROR_CODES.OPERATOR_INACTIVE,
      });
    }
    return operatorId;
  };

  const managementConflict = (): AppError =>
    new AppError(409, "Collection request lifecycle changed; refresh and retry", {
      code: ERROR_CODES.REQUEST_CONFLICT,
    });

  const requireRequestId = (requestId: string): void => {
    if (!isValidObjectIdString(requestId)) {
      throw new AppError(400, "Invalid request ID", {
        code: ERROR_CODES.VALIDATION_ERROR,
      });
    }
  };

  const deliverOutboxBestEffort = async (requestId: string): Promise<void> => {
    try {
      await deliverOutbox(requestId);
    } catch (error) {
      console.error("Collection request notification outbox remains pending", {
        requestId,
        errorName: error instanceof Error ? error.name : "UnknownError",
      });
    }
  };

  const approveRequest = async (
    headers: Headers,
    requestId: string,
    operatorValue: unknown,
    adminId: string,
  ): Promise<ReturnType<typeof toAdminCollectionRequestResponse>> => {
    requireRequestId(requestId);
    const operatorId = normalizeManagementOperatorId(operatorValue);
    const request = await runWithOperatorLocks([operatorId], async (lock) => {
      await ensureActiveOperator(headers, operatorId);
      const current = await runRepository(
        () => repo.findRequestById(requestId),
        "Failed to retrieve collection request",
      );
      if (!current) {
        throw new AppError(404, "Collection request not found", {
          code: ERROR_CODES.REQUEST_NOT_FOUND,
        });
      }
      const now = clock();
      const eventId = randomUUID();
      const request = await lock.runFenced((session) =>
        runRepository(
          () =>
            repo.approveRequest({
              requestId,
              operatorId,
              changedBy: adminId,
              now,
              session,
              notifications: [
                {
                  eventKey: `${requestId}:${eventId}:customer`,
                  recipientId: current.customerId,
                  type: "REQUEST_APPROVED",
                  title: "Collection request approved",
                  message: "Your collection request has been approved.",
                  createdAt: now,
                },
                {
                  eventKey: `${requestId}:${eventId}:operator`,
                  recipientId: operatorId,
                  type: "REQUEST_ASSIGNED",
                  title: "Collection request assigned",
                  message: "A collection request has been assigned to you.",
                  createdAt: now,
                },
              ],
            }),
          "Failed to approve collection request",
        ),
      );
      if (!request) {
        const existing = await runRepository(
          () => repo.findRequestById(requestId),
          "Failed to retrieve collection request",
        );
        if (!existing) {
          throw new AppError(404, "Collection request not found", {
            code: ERROR_CODES.REQUEST_NOT_FOUND,
          });
        }
        throw managementConflict();
      }
      return request;
    });
    await deliverOutboxBestEffort(requestId);
    return toAdminCollectionRequestResponse(request);
  };

  const scheduleRequest = async (
    headers: Headers,
    requestId: string,
  ): Promise<ReturnType<typeof toAdminCollectionRequestResponse>> => {
    requireRequestId(requestId);
    const current = await runRepository(
      () => repo.findRequestById(requestId),
      "Failed to retrieve collection request",
    );
    if (!current) {
      throw new AppError(404, "Collection request not found", {
        code: ERROR_CODES.REQUEST_NOT_FOUND,
      });
    }
    if (
      current.requestStatus !== "APPROVED" ||
      typeof current.operatorId !== "string" ||
      !current.operatorId
    ) {
      throw managementConflict();
    }

    const operatorId = current.operatorId;
    const scheduled = await runWithOperatorLocks([operatorId], async (lock) => {
      const latest = await runRepository(
        () => repo.findRequestById(requestId),
        "Failed to retrieve collection request",
      );
      if (!latest) {
        throw new AppError(404, "Collection request not found", {
          code: ERROR_CODES.REQUEST_NOT_FOUND,
        });
      }
      if (
        latest.requestStatus !== "APPROVED" ||
        latest.operatorId !== operatorId
      ) {
        throw managementConflict();
      }
      await ensureActiveOperator(headers, operatorId);
      const request = await lock.runFenced((session) =>
        runRepository(
          () => repo.scheduleRequest({ requestId, operatorId, session }),
          "Failed to schedule collection request",
        ),
      );
      if (!request) throw managementConflict();
      return request;
    });
    return toAdminCollectionRequestResponse(scheduled);
  };

  const reassignRequest = async (
    headers: Headers,
    requestId: string,
    input: unknown,
    adminId: string,
  ): Promise<ReturnType<typeof toAdminCollectionRequestResponse>> => {
    requireRequestId(requestId);
    if (!isRecord(input)) throw new AppError(400, "Request body is required");
    for (const key of Object.keys(input)) {
      if (key !== "operatorId" && key !== "reason") {
        throw new AppError(400, `Unsupported request field: ${key}`);
      }
    }
    const operatorId = normalizeManagementOperatorId(input.operatorId);
    const reason = normalizeManagementReason(input.reason);
    const existing = await runRepository(
      () => repo.findRequestById(requestId),
      "Failed to retrieve collection request",
    );
    if (!existing) {
      throw new AppError(404, "Collection request not found", {
        code: ERROR_CODES.REQUEST_NOT_FOUND,
      });
    }
    if (existing.operatorId === operatorId) {
      throw new AppError(409, "Operator is already assigned to this request", {
        code: ERROR_CODES.REQUEST_CONFLICT,
      });
    }
    if (
      existing.requestStatus !== "APPROVED" &&
      existing.requestStatus !== "SCHEDULED"
    ) {
      throw managementConflict();
    }
    const expectedStatus =
      existing.requestStatus === "APPROVED" ? "APPROVED" : "SCHEDULED";
    const operatorLocks = [
      operatorId,
      ...(existing.operatorId ? [existing.operatorId] : []),
    ];
    const updated = await runWithOperatorLocks(operatorLocks, async (lock) => {
      await ensureActiveOperator(headers, operatorId);
      const now = clock();
      const eventId = randomUUID();
      const notifications = [
        {
          eventKey: `${requestId}:${eventId}:new-operator`,
          recipientId: operatorId,
          type: "REQUEST_ASSIGNED",
          title: "Collection request assigned",
          message: "A collection request has been assigned to you.",
          createdAt: now,
        },
        ...(existing.operatorId
          ? [
              {
                eventKey: `${requestId}:${eventId}:previous-operator`,
                recipientId: existing.operatorId,
                type: "REQUEST_REASSIGNED",
                title: "Collection request reassigned",
                message: "This collection request has been reassigned.",
                createdAt: now,
              },
            ]
          : []),
      ];
      const updated = await lock.runFenced((session) =>
        runRepository(
          () =>
            repo.reassignRequest({
              requestId,
              expectedOperatorId: existing.operatorId ?? null,
              expectedStatus,
              operatorId,
              changedBy: adminId,
              reason,
              now,
              session,
              notifications,
            }),
          "Failed to reassign collection request",
        ),
      );
      if (!updated) throw managementConflict();
      return updated;
    });
    await deliverOutboxBestEffort(requestId);
    return toAdminCollectionRequestResponse(updated);
  };

  const rejectRequest = async (
    requestId: string,
    rawReason: unknown,
    adminId: string,
  ): Promise<ReturnType<typeof toAdminCollectionRequestResponse>> => {
    requireRequestId(requestId);
    const current = await runRepository(
      () => repo.findRequestById(requestId),
      "Failed to retrieve collection request",
    );
    if (!current) {
      throw new AppError(404, "Collection request not found", {
        code: ERROR_CODES.REQUEST_NOT_FOUND,
      });
    }
    const reason = normalizeManagementReason(rawReason);
    const now = clock();
    const eventId = randomUUID();
    const updated = await runRepository(
      () =>
        repo.rejectRequest({
          requestId,
          changedBy: adminId,
          reason,
          now,
          notifications: [
            {
              eventKey: `${requestId}:${eventId}:customer`,
              recipientId: current.customerId,
              type: "REQUEST_REJECTED",
              title: "Collection request rejected",
              message: `Your collection request was rejected. Reason: ${reason}`,
              createdAt: now,
            },
          ],
        }),
      "Failed to reject collection request",
    );
    if (!updated) {
      const existing = await runRepository(
        () => repo.findRequestById(requestId),
        "Failed to retrieve collection request",
      );
      if (!existing) {
        throw new AppError(404, "Collection request not found", {
          code: ERROR_CODES.REQUEST_NOT_FOUND,
        });
      }
      throw managementConflict();
    }
    await deliverOutboxBestEffort(requestId);
    return toAdminCollectionRequestResponse(updated);
  };

  const startCollection = async (
    requestId: string,
    operatorId: string,
  ): Promise<ReturnType<typeof toAdminCollectionRequestResponse>> => {
    requireRequestId(requestId);
    return runWithOperatorLocks([operatorId], async (lock) => {
      const updated = await lock.runFenced((session) =>
        runRepository(
          () =>
            repo.startCollection({
              requestId,
              operatorId,
              now: clock(),
              session,
            }),
          "Failed to start collection",
        ),
      );
      if (!updated) {
        const existing = await runRepository(
        () => repo.findRequestById(requestId),
        "Failed to retrieve collection request",
        );
        if (!existing) {
        throw new AppError(404, "Collection request not found", {
          code: ERROR_CODES.REQUEST_NOT_FOUND,
        });
        }
        throw managementConflict();
      }
      return toAdminCollectionRequestResponse(updated);
    });
  };

  const retryRequestNotifications = async (requestId: string): Promise<number> => {
    requireRequestId(requestId);
    const request = await runRepository(
      () => repo.findRequestById(requestId),
      "Failed to retrieve collection request",
    );
    if (!request) {
      throw new AppError(404, "Collection request not found", {
        code: ERROR_CODES.REQUEST_NOT_FOUND,
      });
    }
    try {
      return await deliverOutbox(requestId);
    } catch {
      throw new AppError(503, "Notification retry failed; pending events can be retried", {
        code: ERROR_CODES.INTERNAL_ERROR,
      });
    }
  };

  return {
    preview,
    createRequest,
    listCustomerRequests,
    getCustomerRequest,
    listAdminRequests,
    getAdminRequest,
    approveRequest,
    scheduleRequest,
    reassignRequest,
    rejectRequest,
    startCollection,
    listOperatorAssignments,
    getOperatorAssignment,
    retryRequestNotifications,
  };
};

const defaultServices = createCollectionRequestServices({
  repo: createCollectionRequestRepository(),
});

export const previewCollectionRequest = defaultServices.preview;
export const createCollectionRequest = defaultServices.createRequest;
export const listCustomerCollectionRequests = defaultServices.listCustomerRequests;
export const getCustomerCollectionRequest = defaultServices.getCustomerRequest;
export const listAdminCollectionRequests = defaultServices.listAdminRequests;
export const getAdminCollectionRequest = defaultServices.getAdminRequest;
export const approveAdminCollectionRequest = defaultServices.approveRequest;
export const scheduleAdminCollectionRequest = defaultServices.scheduleRequest;
export const reassignAdminCollectionRequest = defaultServices.reassignRequest;
export const rejectAdminCollectionRequest = defaultServices.rejectRequest;
export const startOperatorCollection = defaultServices.startCollection;
export const listOperatorAssignments = defaultServices.listOperatorAssignments;
export const getOperatorAssignment = defaultServices.getOperatorAssignment;
export const retryAdminRequestNotifications =
  defaultServices.retryRequestNotifications;
