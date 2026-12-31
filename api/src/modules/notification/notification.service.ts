import { Types } from "mongoose";
import AppError from "../../errors/AppError.js";
import { randomUUID } from "node:crypto";
import type {
  NotificationOutboxEvent,
  NotificationOutboxRepository,
} from "../collection-request/collection-request.interface.js";
import { createCollectionRequestRepository } from "../collection-request/collection-request.repository.js";
import { createNotificationRepository } from "./notification.repository.js";
import type { NotificationRepository } from "./notification.interface.js";

const PAGE_DEFAULT = 1;
const LIMIT_DEFAULT = 20;
const LIMIT_MAX = 100;
export const NOTIFICATION_OUTBOX_BATCH_SIZE = 25;
const NOTIFICATION_OUTBOX_LEASE_MS = 60_000;
const NOTIFICATION_RETRY_MAX_MS = 60 * 60_000;

const parsePositiveInteger = (value: unknown, field: string, max: number): number => {
  if (value === undefined) return field === "page" ? PAGE_DEFAULT : LIMIT_DEFAULT;
  const text = typeof value === "string" || typeof value === "number" ? String(value) : "";
  if (!/^[1-9]\d*$/.test(text)) {
    throw new AppError(400, `${field} must be a positive integer`);
  }
  const parsed = Number(text);
  if (!Number.isSafeInteger(parsed) || parsed > max) {
    throw new AppError(400, `${field} must not exceed ${max}`);
  }
  return parsed;
};

const toResponse = (item: {
  _id: Types.ObjectId;
  recipientId: string;
  type: string;
  title: string;
  message: string;
  requestId: Types.ObjectId;
  isRead: boolean;
  eventKey: string;
  createdAt: Date;
}) => ({
  _id: String(item._id),
  recipientId: item.recipientId,
  type: item.type,
  title: item.title,
  message: item.message,
  requestId: String(item.requestId),
  isRead: item.isRead,
  eventKey: item.eventKey,
  createdAt: item.createdAt.toISOString(),
});

export interface NotificationServiceDependencies {
  repository?: NotificationRepository;
  outboxRepository?: NotificationOutboxRepository;
}

export const createNotificationService = (
  dependencies: NotificationServiceDependencies = {},
) => {
  const repository = dependencies.repository ?? createNotificationRepository();
  const outboxRepository =
    dependencies.outboxRepository ?? createCollectionRequestRepository();

  const persistOutboxEvent = async (
    requestId: string,
    event: NotificationOutboxEvent,
  ): Promise<void> => {
    if (!Types.ObjectId.isValid(requestId)) {
      throw new AppError(400, "Invalid request ID");
    }
    await repository.createOnce({
      recipientId: event.recipientId,
      type: event.type,
      title: event.title,
      message: event.message,
      requestId: new Types.ObjectId(requestId),
      isRead: false,
      eventKey: event.eventKey,
      createdAt: event.createdAt,
    });
  };

  const list = async (recipientId: string, query: unknown) => {
    if (typeof query !== "object" || query === null || Array.isArray(query)) {
      throw new AppError(400, "Invalid query parameters");
    }
    const params = query as Record<string, unknown>;
    for (const key of Object.keys(params)) {
      if (key !== "page" && key !== "limit") {
        throw new AppError(400, `Unsupported query field: ${key}`);
      }
    }
    const limit = parsePositiveInteger(params.limit, "limit", LIMIT_MAX);
    const page = parsePositiveInteger(
      params.page,
      "page",
      Math.floor(Number.MAX_SAFE_INTEGER / limit),
    );
    const [items, total] = await Promise.all([
      repository.list(recipientId, (page - 1) * limit, limit),
      repository.count(recipientId),
    ]);
    return {
      notifications: items.map(toResponse),
      pagination: {
        page,
        limit,
        total,
        totalPages: total === 0 ? 0 : Math.ceil(total / limit),
      },
    };
  };

  const markRead = async (recipientId: string, rawId: unknown) => {
    if (typeof rawId !== "string" || !/^[0-9a-fA-F]{24}$/.test(rawId)) {
      throw new AppError(400, "Invalid notification ID");
    }
    const item = await repository.markRead(recipientId, rawId);
    if (!item) throw new AppError(404, "Notification not found");
    return toResponse(item);
  };

  const markAllRead = (recipientId: string) =>
    repository.markAllRead(recipientId);

  const processOutboxBatch = async (
    requestId?: string,
  ): Promise<{ deliveredCount: number; failedCount: number }> => {
    let delivered = 0;
    let failed = 0;
    for (let index = 0; index < NOTIFICATION_OUTBOX_BATCH_SIZE; index += 1) {
      const now = new Date();
      const claimToken = randomUUID();
      const claim = await outboxRepository.claimPendingNotificationEvent({
        now,
        claimToken,
        claimExpiresAt: new Date(now.getTime() + NOTIFICATION_OUTBOX_LEASE_MS),
        ...(requestId ? { requestId } : {}),
      });
      if (!claim) break;

      try {
        await persistOutboxEvent(claim.requestId, claim.event);
        const markedDelivered =
          await outboxRepository.markNotificationEventDelivered(
            claim.requestId,
            claim.event.eventKey,
            claimToken,
            new Date(),
          );
        if (markedDelivered) delivered += 1;
      } catch (error) {
        failed += 1;
        const attempts = Math.max(1, claim.event.attempts ?? 1);
        const retryDelay = Math.min(
          NOTIFICATION_RETRY_MAX_MS,
          1_000 * 2 ** Math.min(attempts, 12),
        );
        try {
          const released = await outboxRepository.releaseNotificationEventClaim(
            claim.requestId,
            claim.event.eventKey,
            claimToken,
            new Date(Date.now() + retryDelay),
          );
          if (!released) {
            console.error("Notification outbox claim could not be released", {
              requestId: claim.requestId,
              eventKey: claim.event.eventKey,
            });
          }
        } catch (releaseError) {
          console.error("Notification outbox claim release failed", {
            requestId: claim.requestId,
            eventKey: claim.event.eventKey,
            errorName:
              releaseError instanceof Error
                ? releaseError.name
                : "UnknownError",
          });
        }
        console.error("Notification outbox event remains pending", {
          requestId: claim.requestId,
          eventKey: claim.event.eventKey,
          errorName: error instanceof Error ? error.name : "UnknownError",
        });
      }
    }
    return { deliveredCount: delivered, failedCount: failed };
  };

  const deliverRequestOutbox = async (requestId: string): Promise<number> => {
    const result = await processOutboxBatch(requestId);
    if (result.failedCount > 0) {
      throw new Error("One or more notification events could not be delivered");
    }
    return result.deliveredCount;
  };

  const processPendingOutboxBatch = async (): Promise<number> => {
    const result = await processOutboxBatch();
    return result.deliveredCount;
  };

  return {
    list,
    markRead,
    markAllRead,
    persistOutboxEvent,
    deliverRequestOutbox,
    processPendingOutboxBatch,
  };
};

const defaultService = createNotificationService();
export const listNotifications = defaultService.list;
export const markNotificationRead = defaultService.markRead;
export const markAllNotificationsRead = defaultService.markAllRead;
export const persistNotificationOutboxEvent = defaultService.persistOutboxEvent;
export const deliverRequestNotificationOutbox = defaultService.deliverRequestOutbox;
export const processPendingNotificationOutboxBatch =
  defaultService.processPendingOutboxBatch;
