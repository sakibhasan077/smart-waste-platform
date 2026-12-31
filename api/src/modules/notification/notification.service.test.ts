import assert from "node:assert/strict";
import test from "node:test";
import { Types } from "mongoose";
import AppError from "../../errors/AppError.js";
import { createNotificationService } from "./notification.service.js";
import { createNotificationOutboxWorker } from "./notification-outbox.worker.js";
import type {
  NotificationOutboxEvent,
  NotificationOutboxRepository,
} from "../collection-request/collection-request.interface.js";
import type {
  Notification,
  NotificationRecord,
  NotificationRepository,
} from "./notification.interface.js";

const setup = (outboxRepository?: NotificationOutboxRepository) => {
  const records: NotificationRecord[] = [];
  const repository: NotificationRepository = {
    createOnce: async (notification: Notification) => {
      if (
        !records.some(
          (item) =>
            item.recipientId === notification.recipientId &&
            item.eventKey === notification.eventKey,
        )
      ) {
        records.push({
          ...notification,
          _id: new Types.ObjectId(),
        });
      }
    },
    list: async (recipientId, skip, limit) =>
      records
        .filter((item) => item.recipientId === recipientId)
        .sort((left, right) => right.createdAt.getTime() - left.createdAt.getTime())
        .slice(skip, skip + limit),
    count: async (recipientId) =>
      records.filter((item) => item.recipientId === recipientId).length,
    markRead: async (recipientId, notificationId) => {
      const item = records.find(
        (candidate) =>
          candidate.recipientId === recipientId &&
          String(candidate._id) === notificationId,
      );
      if (!item) return null;
      item.isRead = true;
      return item;
    },
    markAllRead: async (recipientId) => {
      let changed = 0;
      for (const item of records) {
        if (item.recipientId === recipientId && !item.isRead) {
          item.isRead = true;
          changed += 1;
        }
      }
      return changed;
    },
  };
  return {
    service: createNotificationService({ repository, outboxRepository }),
    records,
  };
};

test("notifications are deduplicated and listing/read operations are owner-scoped", async () => {
  const { service, records } = setup();
  const requestId = new Types.ObjectId();
  const event: Notification = {
    recipientId: "user-1",
    type: "REQUEST_APPROVED",
    title: "Approved",
    message: "Request approved",
    requestId,
    isRead: false,
    eventKey: "request:approved",
    createdAt: new Date("2026-01-01T00:00:00.000Z"),
  };
  await service.persistOutboxEvent(String(requestId), event);
  await service.persistOutboxEvent(String(requestId), event);
  assert.equal(records.length, 1);

  const listed = await service.list("user-1", {});
  assert.equal(listed.pagination.total, 1);
  assert.equal(listed.notifications[0]?.recipientId, "user-1");
  const notificationId = listed.notifications[0]?._id;
  assert.ok(notificationId);
  await assert.rejects(
    service.markRead("user-2", notificationId),
    (error: unknown) => error instanceof AppError && error.statusCode === 404,
  );
  const read = await service.markRead("user-1", notificationId);
  assert.equal(read.isRead, true);

  await service.persistOutboxEvent(String(requestId), {
    ...event,
    eventKey: "request:second",
  });

  test("outbox delivery preserves request ownership and claims events once", async () => {
    const requestId = new Types.ObjectId();
    const pending: {
      requestId: string;
      event: NotificationOutboxEvent;
    } = {
      requestId: String(requestId),
      event: {
        eventKey: "request:event:customer",
        recipientId: "user-1",
        type: "REQUEST_APPROVED",
        title: "Approved",
        message: "Request approved",
        createdAt: new Date("2026-01-01T00:00:00.000Z"),
      },
    };
    const outboxRepository: NotificationOutboxRepository = {
      claimPendingNotificationEvent: async ({
        now,
        claimToken,
        claimExpiresAt,
        requestId: requestedId,
      }) => {
        if (
          pending.event.deliveredAt ||
          pending.event.claimExpiresAt &&
            pending.event.claimExpiresAt > now ||
          pending.event.nextRetryAt &&
            pending.event.nextRetryAt > now ||
          requestedId && requestedId !== pending.requestId
        ) {
          return null;
        }
        pending.event.claimToken = claimToken;
        pending.event.claimExpiresAt = claimExpiresAt;
        pending.event.attempts = (pending.event.attempts ?? 0) + 1;
        return {
          requestId: pending.requestId,
          event: { ...pending.event },
        };
      },
      markNotificationEventDelivered: async (
        claimedRequestId,
        eventKey,
        claimToken,
        deliveredAt,
      ) => {
        if (
          claimedRequestId !== pending.requestId ||
          eventKey !== pending.event.eventKey ||
          claimToken !== pending.event.claimToken ||
          pending.event.deliveredAt
        ) {
          return false;
        }
        pending.event.deliveredAt = deliveredAt;
        delete pending.event.claimToken;
        delete pending.event.claimExpiresAt;
        return true;
      },
      releaseNotificationEventClaim: async (
        claimedRequestId,
        eventKey,
        claimToken,
        nextRetryAt,
      ) => {
        if (
          claimedRequestId !== pending.requestId ||
          eventKey !== pending.event.eventKey ||
          claimToken !== pending.event.claimToken
        ) {
          return false;
        }
        pending.event.nextRetryAt = nextRetryAt;
        delete pending.event.claimToken;
        delete pending.event.claimExpiresAt;
        return true;
      },
    };
    const { service, records } = setup(outboxRepository);

    assert.equal(await service.processPendingOutboxBatch(), 1);
    assert.equal(records.length, 1);
    assert.equal(String(records[0]?.requestId), String(requestId));
    assert.ok(pending.event.deliveredAt instanceof Date);
    assert.equal(pending.event.attempts, 1);
  });

  test("failed outbox delivery is delayed and remains retryable", async () => {
    const requestId = new Types.ObjectId();
    const pending: NotificationOutboxEvent = {
      eventKey: "request:retry",
      recipientId: "user-1",
      type: "REQUEST_REJECTED",
      title: "Rejected",
      message: "Request rejected",
      createdAt: new Date(),
    };
    let claimedToken: string | undefined;
    let claimedUntil: Date | undefined;
    let nextRetryAt: Date | undefined;
    let attempts = 0;
    let delivered = false;
    let shouldFail = true;
    const outboxRepository: NotificationOutboxRepository = {
      claimPendingNotificationEvent: async (input) => {
        if (pending.deliveredAt) return null;
        if (
          attempts > 0 &&
          nextRetryAt &&
          nextRetryAt > input.now
        ) {
          return null;
        }
        if (claimedToken && claimedUntil && claimedUntil > input.now) return null;
        claimedToken = input.claimToken;
        claimedUntil = input.claimExpiresAt;
        attempts += 1;
        return {
          requestId: String(requestId),
          event: { ...pending, attempts },
        };
      },
      markNotificationEventDelivered: async (
        _requestId,
        _eventKey,
        claimToken,
        deliveredAt,
      ) => {
        if (claimToken !== claimedToken) return false;
        delivered = true;
        pending.deliveredAt = deliveredAt;
        claimedToken = undefined;
        claimedUntil = undefined;
        return true;
      },
      releaseNotificationEventClaim: async (
        _requestId,
        _eventKey,
        claimToken,
        retryAt,
      ) => {
        if (claimToken !== claimedToken) return false;
        nextRetryAt = retryAt;
        claimedToken = undefined;
        claimedUntil = undefined;
        return true;
      },
    };
    const records: NotificationRecord[] = [];
    const repository: NotificationRepository = {
      createOnce: async (notification) => {
        if (shouldFail) throw new Error("temporary notification store failure");
        records.push({ ...notification, _id: new Types.ObjectId() });
      },
      list: async () => records,
      count: async () => records.length,
      markRead: async () => null,
      markAllRead: async () => 0,
    };
    const service = createNotificationService({ repository, outboxRepository });

    await assert.rejects(service.deliverRequestOutbox(String(requestId)));
    assert.ok(nextRetryAt instanceof Date && nextRetryAt > new Date());
    assert.equal(attempts, 1);
    assert.equal(await service.processPendingOutboxBatch(), 0);

    nextRetryAt = new Date(0);
    shouldFail = false;
    assert.equal(await service.processPendingOutboxBatch(), 1);
    assert.equal(attempts, 2);
    assert.equal(records.length, 1);
    assert.equal(delivered, true);
  });

  test("notification worker starts one periodic loop and waits for an active batch on stop", async () => {
    let calls = 0;
    let finishBatch: (() => void) | undefined;
    const worker = createNotificationOutboxWorker(
      async () => {
        calls += 1;
        await new Promise<void>((resolve) => {
          finishBatch = resolve;
        });
        return 0;
      },
      5,
    );

    worker.start();
    worker.start();
    await new Promise((resolve) => setTimeout(resolve, 15));
    assert.equal(calls, 1);
    let stopped = false;
    const stopping = worker.stop().then(() => {
      stopped = true;
    });
    assert.equal(stopped, false);
    finishBatch?.();
    await stopping;
    assert.equal(stopped, true);
  });
  assert.equal(await service.markAllRead("user-1"), 1);
  assert.equal((await service.list("user-2", {})).pagination.total, 0);
});
