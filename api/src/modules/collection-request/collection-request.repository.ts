import { Types } from "mongoose";
import CategoryModel from "../category/category.model.js";
import ServiceAreaModel from "../service-area/service-area.model.js";
import CollectionRequestModel from "./collection-request.model.js";
import { DEACTIVATION_UNASSIGN_STATUSES } from "./collection-request.constants.js";
import RequestCounterModel from "./request-counter.model.js";
import RequestSubmissionModel from "./request-submission.model.js";
import WasteImageModel from "./waste-image.model.js";
import type {
  AdminRequestListFilter,
  AdminRequestListFindOptions,
  CategoryCatalogRecord,
  CollectionRequest,
  CollectionRequestRecord,
  CollectionRequestRepository,
  NotificationOutboxEvent,
  RequestSubmission,
  RequestSubmissionRecord,
  RequestSubmissionTakeoverInput,
  ReservationCompleteInput,
  ReservationFenceInput,
  ReservationReleaseInput,
  ServiceAreaCatalogRecord,
  WasteImageRecord,
} from "./collection-request.interface.js";

export type DuplicateKeyKind = "submission" | "idempotency" | "requestNumber";

export class DuplicateKeyError extends Error {
  public readonly kind: DuplicateKeyKind;

  constructor(kind: DuplicateKeyKind) {
    super(`Duplicate key for ${kind}`);
    this.name = "DuplicateKeyError";
    this.kind = kind;
  }
}

const isDuplicateKeyError = (error: unknown): boolean => {
  if (typeof error !== "object" || error === null) {
    return false;
  }
  const candidate = error as {
    code?: unknown;
    cause?: unknown;
    keyPattern?: Record<string, unknown>;
  };
  if (candidate.code === 11000) {
    return true;
  }
  return candidate.cause !== undefined && isDuplicateKeyError(candidate.cause);
};

const isRequestNumberDuplicate = (error: unknown): boolean => {
  if (typeof error !== "object" || error === null) {
    return false;
  }
  const candidate = error as {
    keyPattern?: Record<string, unknown>;
    keyValue?: Record<string, unknown>;
    cause?: unknown;
  };
  if (
    candidate.keyPattern?.requestNumber !== undefined ||
    candidate.keyValue?.requestNumber !== undefined
  ) {
    return true;
  }
  if (candidate.cause !== undefined) {
    return isRequestNumberDuplicate(candidate.cause);
  }
  return false;
};

const toPlainDocument = <T>(document: T): T => {
  const candidate = document as unknown as { toObject?: () => T };
  return typeof candidate?.toObject === "function"
    ? candidate.toObject()
    : document;
};

export const createCollectionRequestRepository =
  (): CollectionRequestRepository => {
    return {
      findServiceAreaById: async (id) => {
        const area = await ServiceAreaModel.findById(id)
          .select("_id name cityOrDistrict isActive")
          .lean()
          .exec();
        return (area as ServiceAreaCatalogRecord | null) ?? null;
      },

      findCategoriesByIds: async (ids) => {
        const categories = await CategoryModel.find({ _id: { $in: ids } })
          .select("_id name pricePerKg isActive")
          .lean()
          .exec();
        return categories as unknown as CategoryCatalogRecord[];
      },

      findImagesByIds: async (ids) => {
        const images = await WasteImageModel.find({ _id: { $in: ids } })
          .lean()
          .exec();
        return images as unknown as WasteImageRecord[];
      },

      claimImage: async ({ imageId, ownerId, requestId }) => {
        const image = await WasteImageModel.findOneAndUpdate(
          {
            _id: imageId,
            ownerId,
            status: "AVAILABLE",
          },
          {
            $set: {
              status: "CLAIMED",
              requestId,
            },
          },
          { new: true },
        )
          .lean()
          .exec();
        return (image as unknown as WasteImageRecord | null) ?? null;
      },

      releaseImagesByAttempt: async ({ ownerId, requestId }) => {
        const result = await WasteImageModel.updateMany(
          {
            ownerId,
            requestId,
            status: "CLAIMED",
          },
          {
            $set: { status: "AVAILABLE" },
            $unset: { requestId: 1 },
          },
        ).exec();
        return result.modifiedCount ?? 0;
      },

      findSubmission: async (customerId, idempotencyKey) => {
        const submission = await RequestSubmissionModel.findOne({
          customerId,
          idempotencyKey,
        })
          .lean()
          .exec();
        return (submission as unknown as RequestSubmissionRecord | null) ?? null;
      },

      createSubmission: async (submission: RequestSubmission) => {
        try {
          const document = await RequestSubmissionModel.create(submission);
          return toPlainDocument(
            document as unknown as RequestSubmissionRecord,
          );
        } catch (error) {
          if (isDuplicateKeyError(error)) {
            throw new DuplicateKeyError("submission");
          }
          throw error;
        }
      },

      takeoverSubmission: async (
        input: RequestSubmissionTakeoverInput,
      ) => {
        const updated = await RequestSubmissionModel.findOneAndUpdate(
          {
            customerId: input.customerId,
            idempotencyKey: input.idempotencyKey,
            status: "PROCESSING",
            lockToken: input.observedLockToken,
            leaseExpiresAt: { $lte: input.now },
            commitToken: { $exists: false },
          },
          {
            $set: {
              lockToken: input.newLockToken,
              attemptRequestId: input.newAttemptRequestId,
              lockedAt: input.now,
              leaseExpiresAt: input.leaseExpiresAt,
            },
          },
          { new: true },
        )
          .lean()
          .exec();
        return (
          (updated as unknown as RequestSubmissionRecord | null) ?? null
        );
      },

      fenceCheck: async (input: ReservationFenceInput) => {
        const result = await RequestSubmissionModel.updateOne(
          {
            customerId: input.customerId,
            idempotencyKey: input.idempotencyKey,
            status: "PROCESSING",
            lockToken: input.lockToken,
            leaseExpiresAt: { $gt: input.now },
          },
          {
            $set: { lastFenceCheckAt: input.now },
          },
        ).exec();
        return result.matchedCount === 1;
      },

      claimInsertOwnership: async (input: ReservationFenceInput) => {
        const result = await RequestSubmissionModel.updateOne(
          {
            customerId: input.customerId,
            idempotencyKey: input.idempotencyKey,
            status: "PROCESSING",
            lockToken: input.lockToken,
            leaseExpiresAt: { $gt: input.now },
            $or: [
              { commitToken: { $exists: false } },
              { commitToken: input.lockToken },
            ],
          },
          {
            $set: {
              commitToken: input.lockToken,
              committedAt: input.now,
            },
          },
        ).exec();
        return result.matchedCount === 1;
      },

      completeSubmission: async (input: ReservationCompleteInput) => {
        const result = await RequestSubmissionModel.updateOne(
          {
            customerId: input.customerId,
            idempotencyKey: input.idempotencyKey,
            status: "PROCESSING",
            lockToken: input.lockToken,
            $or: [
              { commitToken: { $exists: false } },
              { commitToken: input.lockToken },
            ],
          },
          {
            $set: {
              status: "COMPLETED",
              completedRequestId: input.completedRequestId,
            },
          },
        ).exec();
        return result.modifiedCount === 1;
      },

      releaseSubmission: async (input: ReservationReleaseInput) => {
        const result = await RequestSubmissionModel.deleteOne({
          customerId: input.customerId,
          idempotencyKey: input.idempotencyKey,
          status: "PROCESSING",
          lockToken: input.lockToken,
          $or: [
            { commitToken: { $exists: false } },
            { commitToken: input.lockToken },
          ],
        }).exec();
        return result.deletedCount === 1;
      },

      findRequestById: async (id) => {
        if (typeof id === "string" && !/^[0-9a-fA-F]{24}$/.test(id)) {
          return null;
        }
        const request = await CollectionRequestModel.findById(id)
          .lean()
          .exec();
        return (request as unknown as CollectionRequestRecord | null) ?? null;
      },

      findRequestByCustomerAndKey: async (customerId, idempotencyKey) => {
        const request = await CollectionRequestModel.findOne({
          customerId,
          idempotencyKey,
        })
          .lean()
          .exec();
        return (request as unknown as CollectionRequestRecord | null) ?? null;
      },

      createRequest: async (
        request: CollectionRequest & { _id: Types.ObjectId },
      ) => {
        try {
          const document = await CollectionRequestModel.create({
            ...request,
            _id: request._id,
          });
          return toPlainDocument(
            document as unknown as CollectionRequestRecord,
          );
        } catch (error) {
          if (isDuplicateKeyError(error)) {
            throw new DuplicateKeyError(
              isRequestNumberDuplicate(error) ? "requestNumber" : "idempotency",
            );
          }
          throw error;
        }
      },

      nextRequestSequence: async (dateKey) => {
        for (let attempt = 0; attempt < 5; attempt += 1) {
          try {
            const counter = await RequestCounterModel.findOneAndUpdate(
              { _id: dateKey },
              { $inc: { sequence: 1 } },
              {
                upsert: true,
                new: true,
                setDefaultsOnInsert: true,
              },
            )
              .lean()
              .exec();
            if (!counter || typeof counter.sequence !== "number") {
              throw new Error("Request counter update failed");
            }
            return counter.sequence;
          } catch (error) {
            if (isDuplicateKeyError(error) && attempt < 4) {
              continue;
            }
            throw error;
          }
        }
        throw new Error("Request counter update failed");
      },

      listRequests: async (options: AdminRequestListFindOptions) => {
        const requests = await CollectionRequestModel.find(options.filter)
          .sort(options.sort)
          .skip(options.skip)
          .limit(options.limit)
          .lean()
          .exec();
        return requests as unknown as CollectionRequestRecord[];
      },

      countRequests: async (filter: AdminRequestListFilter) =>
        CollectionRequestModel.countDocuments(filter).exec(),

      findRequestByIdForCustomer: async (id, customerId) => {
        if (typeof id === "string" && !/^[0-9a-fA-F]{24}$/.test(id)) {
          return null;
        }
        const request = await CollectionRequestModel.findOne({
          _id: id,
          customerId,
        })
          .lean()
          .exec();
        return (request as unknown as CollectionRequestRecord | null) ?? null;
      },

      listCustomerRequests: async ({ filter, skip, limit }) => {
        const query: Record<string, unknown> = { customerId: filter.customerId };
        if (filter.requestStatus) {
          query.requestStatus = filter.requestStatus;
        }
        if (filter.requestNumber) {
          query.requestNumber = filter.requestNumber;
        }
        const requests = await CollectionRequestModel.find(query)
          .sort({ createdAt: -1, _id: -1 })
          .skip(skip)
          .limit(limit)
          .lean()
          .exec();
        return requests as unknown as CollectionRequestRecord[];
      },

      countCustomerRequests: async (filter) => {
        const query: Record<string, unknown> = { customerId: filter.customerId };
        if (filter.requestStatus) {
          query.requestStatus = filter.requestStatus;
        }
        if (filter.requestNumber) {
          query.requestNumber = filter.requestNumber;
        }
        return CollectionRequestModel.countDocuments(query).exec();
      },

      findRequestByIdForOperator: async (id, operatorId) => {
        if (typeof id === "string" && !/^[0-9a-fA-F]{24}$/.test(id)) {
          return null;
        }
        const request = await CollectionRequestModel.findOne({
          _id: id,
          operatorId,
        })
          .lean()
          .exec();
        return (request as unknown as CollectionRequestRecord | null) ?? null;
      },

      listOperatorAssignments: async ({ filter, skip, limit }) => {
        const query: Record<string, unknown> = { operatorId: filter.operatorId };
        if (filter.requestStatus) {
          query.requestStatus = filter.requestStatus;
        }
        if (filter.requestNumber) {
          query.requestNumber = filter.requestNumber;
        }
        const requests = await CollectionRequestModel.find(query)
          .sort({ createdAt: -1, _id: -1 })
          .skip(skip)
          .limit(limit)
          .lean()
          .exec();
        return requests as unknown as CollectionRequestRecord[];
      },

      countOperatorAssignments: async (filter) => {
        const query: Record<string, unknown> = { operatorId: filter.operatorId };
        if (filter.requestStatus) {
          query.requestStatus = filter.requestStatus;
        }
        if (filter.requestNumber) {
          query.requestNumber = filter.requestNumber;
        }
        return CollectionRequestModel.countDocuments(query).exec();
      },

      approveRequest: async ({
        requestId,
        operatorId,
        changedBy,
        now,
        notifications,
        session,
      }) => {
        const request = await CollectionRequestModel.findOneAndUpdate(
          { _id: requestId, requestStatus: "REQUESTED", operatorId: null },
          {
            $set: { requestStatus: "APPROVED", operatorId },
            $push: {
              assignmentHistory: {
                action: "ASSIGNED",
                previousOperatorId: null,
                operatorId,
                changedBy,
                reason: null,
                createdAt: now,
              },
              notificationOutbox: { $each: notifications },
            },
          },
          { new: true, runValidators: true, session },
        )
          .select("+notificationOutbox")
          .lean()
          .exec();
        return (request as unknown as CollectionRequestRecord | null) ?? null;
      },

      scheduleRequest: async ({ requestId, operatorId, session }) => {
        const query = CollectionRequestModel.findOneAndUpdate(
          {
            _id: requestId,
            requestStatus: "APPROVED",
            operatorId,
          },
          { $set: { requestStatus: "SCHEDULED" } },
          { new: true, runValidators: true, session },
        )
          .lean()
          .select("+notificationOutbox");
        const request = await query.exec();
        return (request as unknown as CollectionRequestRecord | null) ?? null;
      },

      reassignRequest: async ({
        requestId,
        expectedOperatorId,
        expectedStatus,
        operatorId,
        changedBy,
        reason,
        now,
        notifications,
        session,
      }) => {
        const request = await CollectionRequestModel.findOneAndUpdate(
          {
            _id: requestId,
            requestStatus: expectedStatus,
            operatorId: expectedOperatorId,
            collectionStartedAt: null,
          },
          {
            $set: { operatorId },
            $push: {
              assignmentHistory: {
                action: "REASSIGNED",
                previousOperatorId: expectedOperatorId,
                operatorId,
                changedBy,
                reason,
                createdAt: now,
              },
              notificationOutbox: { $each: notifications },
            },
          },
          { new: true, runValidators: true, session },
        )
          .select("+notificationOutbox")
          .lean()
          .exec();
        return (request as unknown as CollectionRequestRecord | null) ?? null;
      },

      rejectRequest: async ({
        requestId,
        changedBy,
        reason,
        now,
        notifications,
        session,
      }) => {
        const request = await CollectionRequestModel.findOneAndUpdate(
          { _id: requestId, requestStatus: "REQUESTED" },
          {
            $set: {
              requestStatus: "REJECTED",
              rejection: { reason, rejectedBy: changedBy, rejectedAt: now },
            },
            $push: { notificationOutbox: { $each: notifications } },
          },
          { new: true, runValidators: true, session },
        )
          .select("+notificationOutbox")
          .lean()
          .exec();
        return (request as unknown as CollectionRequestRecord | null) ?? null;
      },

      startCollection: async ({ requestId, operatorId, now, session }) => {
        const request = await CollectionRequestModel.findOneAndUpdate(
          {
            _id: requestId,
            requestStatus: "SCHEDULED",
            operatorId,
            collectionStartedAt: null,
          },
          { $set: { collectionStartedAt: now } },
          { new: true, runValidators: true, session },
        )
          .lean()
          .exec();
        return (request as unknown as CollectionRequestRecord | null) ?? null;
      },

      unassignRequests: async ({ operatorId, changedBy, now, session }) => {
        const result = await CollectionRequestModel.updateMany(
          {
            operatorId,
            requestStatus: { $in: DEACTIVATION_UNASSIGN_STATUSES },
          },
          {
            $set: { operatorId: null },
            $push: {
              assignmentHistory: {
                action: "UNASSIGNED",
                previousOperatorId: operatorId,
                operatorId: null,
                changedBy,
                reason: "Operator deactivated",
                createdAt: now,
              },
            },
          },
          { runValidators: true, session },
        ).exec();
        return result.modifiedCount;
      },

      countEligibleAssignedRequests: (operatorId, session) =>
        CollectionRequestModel.countDocuments({
          operatorId,
          requestStatus: { $in: DEACTIVATION_UNASSIGN_STATUSES },
        })
          .session(session ?? null)
          .exec(),

      getPendingNotificationEvents: async (requestId) => {
        const request = await CollectionRequestModel.findById(requestId)
          .select("+notificationOutbox")
          .lean()
          .exec();
        const record = request as unknown as CollectionRequestRecord | null;
        return (record?.notificationOutbox ?? []).filter(
          (event) => event.deliveredAt === undefined,
        );
      },

      claimPendingNotificationEvent: async ({
        now,
        claimToken,
        claimExpiresAt,
        requestId,
      }) => {
        const eligibleEvent = {
          deliveredAt: { $exists: false },
          $and: [
            {
              $or: [
                { nextRetryAt: { $exists: false } },
                { nextRetryAt: { $lte: now } },
              ],
            },
            {
              $or: [
                { claimExpiresAt: { $exists: false } },
                { claimExpiresAt: { $lte: now } },
              ],
            },
          ],
        };
        const filter = {
          ...(requestId ? { _id: requestId } : {}),
          notificationOutbox: { $elemMatch: eligibleEvent },
        };
        const request = await CollectionRequestModel.findOneAndUpdate(
          filter,
          {
            $set: {
              "notificationOutbox.$.claimToken": claimToken,
              "notificationOutbox.$.claimExpiresAt": claimExpiresAt,
            },
            $inc: { "notificationOutbox.$.attempts": 1 },
          },
          {
            new: true,
            sort: { createdAt: 1, _id: 1 },
          },
        )
          .select("+notificationOutbox")
          .lean()
          .exec();
        const record = request as unknown as CollectionRequestRecord | null;
        const event = record?.notificationOutbox?.find(
          (candidate) => candidate.claimToken === claimToken,
        );
        return record && event
          ? { requestId: String(record._id), event }
          : null;
      },

      markNotificationEventDelivered: async (
        requestId,
        eventKey,
        claimToken,
        deliveredAt,
      ) => {
        const result = await CollectionRequestModel.updateOne(
          {
            _id: requestId,
            notificationOutbox: {
              $elemMatch: {
                eventKey,
                claimToken,
                deliveredAt: { $exists: false },
              },
            },
          },
          {
            $set: {
              "notificationOutbox.$.deliveredAt": deliveredAt,
            },
            $unset: {
              "notificationOutbox.$.claimToken": 1,
              "notificationOutbox.$.claimExpiresAt": 1,
              "notificationOutbox.$.nextRetryAt": 1,
            },
          },
        ).exec();
        return result.modifiedCount === 1;
      },

      releaseNotificationEventClaim: async (
        requestId,
        eventKey,
        claimToken,
        nextRetryAt,
      ) => {
        const result = await CollectionRequestModel.updateOne(
          {
            _id: requestId,
            notificationOutbox: {
              $elemMatch: {
                eventKey,
                claimToken,
                deliveredAt: { $exists: false },
              },
            },
          },
          {
            $set: { "notificationOutbox.$.nextRetryAt": nextRetryAt },
            $unset: {
              "notificationOutbox.$.claimToken": 1,
              "notificationOutbox.$.claimExpiresAt": 1,
            },
          },
        ).exec();
        return result.modifiedCount === 1;
      },
    };
  };

export const createAttemptObjectId = (): Types.ObjectId => new Types.ObjectId();
