import assert from "node:assert/strict";
import test from "node:test";
import AppError from "../../errors/AppError.js";
import {
  createOperatorLockRunner,
  type OperatorLifecycleLock,
  type OperatorLifecycleLockStore,
} from "./operator-lifecycle.service.js";
import type { OperatorLifecycleStatus } from "./operator-lifecycle.model.js";

interface MemoryLifecycleRecord {
  status: OperatorLifecycleStatus;
  lockToken?: string;
  lockFence: number;
  lockExpiresAt?: Date;
}

class MemoryLifecycleStore implements OperatorLifecycleLockStore {
  readonly records = new Map<string, MemoryLifecycleRecord>();

  async ensure(operatorId: string): Promise<void> {
    if (!this.records.has(operatorId)) {
      this.records.set(operatorId, { status: "ACTIVE", lockFence: 0 });
    }
  }

  async acquire(input: {
    lock: OperatorLifecycleLock;
    allowedStatuses: OperatorLifecycleStatus[];
    now: Date;
    leaseExpiresAt: Date;
  }): Promise<number | null> {
    const record = this.records.get(input.lock.id);
    if (
      !record ||
      !input.allowedStatuses.includes(record.status) ||
      (record.lockToken !== undefined &&
        (!record.lockExpiresAt || record.lockExpiresAt > input.now))
    ) {
      return null;
    }
    record.lockToken = input.lock.token;
    record.lockFence += 1;
    record.lockExpiresAt = input.leaseExpiresAt;
    return record.lockFence;
  }

  async renew(input: {
    lock: OperatorLifecycleLock;
    now: Date;
    leaseExpiresAt: Date;
  }): Promise<boolean> {
    const record = this.records.get(input.lock.id);
    if (!this.owns(record, input.lock, input.now)) return false;
    record.lockExpiresAt = input.leaseExpiresAt;
    return true;
  }

  async runInTransaction<T>(
    operation: () => Promise<T>,
  ): Promise<T> {
    return operation();
  }

  async fence(input: {
    lock: OperatorLifecycleLock;
    now: Date;
    leaseExpiresAt: Date;
  }): Promise<boolean> {
    const record = this.records.get(input.lock.id);
    if (!this.owns(record, input.lock, input.now)) return false;
    record.lockExpiresAt = input.leaseExpiresAt;
    return true;
  }

  async setStatus(input: {
    lock: OperatorLifecycleLock;
    status: OperatorLifecycleStatus;
    now: Date;
  }): Promise<boolean> {
    const record = this.records.get(input.lock.id);
    if (!this.owns(record, input.lock, input.now)) return false;
    record.status = input.status;
    return true;
  }

  async release(input: {
    lock: OperatorLifecycleLock;
    now: Date;
  }): Promise<boolean> {
    const record = this.records.get(input.lock.id);
    if (!this.owns(record, input.lock, input.now)) return false;
    delete record.lockToken;
    delete record.lockExpiresAt;
    return true;
  }

  private owns(
    record: MemoryLifecycleRecord | undefined,
    lock: OperatorLifecycleLock,
    now: Date,
  ): record is MemoryLifecycleRecord {
    return (
      record !== undefined &&
      record.lockToken === lock.token &&
      record.lockFence === lock.fence &&
      record.lockExpiresAt !== undefined &&
      record.lockExpiresAt > now
    );
  }
}

const deferred = <T>() => {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((complete) => {
    resolve = complete;
  });
  return { promise, resolve };
};

test("expired lease takeover fences a stale owner and protects the new lock", async () => {
  const store = new MemoryLifecycleStore();
  let currentTime = new Date("2026-01-01T00:00:00.000Z");
  const runner = createOperatorLockRunner({
    store,
    now: () => new Date(currentTime),
    leaseDurationMs: 100,
    heartbeatIntervalMs: 10_000,
  });
  const firstAcquired = deferred<void>();
  const releaseFirst = deferred<void>();
  const secondAcquired = deferred<void>();
  const releaseSecond = deferred<void>();
  let secondToken: string | undefined;

  const firstOwner = runner(["operator-1"], async (lock) => {
    firstAcquired.resolve();
    await releaseFirst.promise;
    await assert.rejects(
      lock.assertOwned(),
      (error: unknown) =>
        error instanceof AppError && error.statusCode === 409,
    );
    await assert.rejects(
      lock.setStatus("DEACTIVATING"),
      (error: unknown) =>
        error instanceof AppError && error.statusCode === 409,
    );
  });
  await firstAcquired.promise;

  currentTime = new Date(currentTime.getTime() + 101);
  const secondOwner = runner(["operator-1"], async (lock) => {
    secondToken = store.records.get("operator-1")?.lockToken;
    secondAcquired.resolve();
    await releaseSecond.promise;
    await lock.setStatus("DEACTIVATING");
  });
  await secondAcquired.promise;

  releaseFirst.resolve();
  await assert.rejects(
    firstOwner,
    (error: unknown) =>
      error instanceof AppError &&
      error.statusCode === 503 &&
      error.code === "OPERATOR_LIFECYCLE_RECOVERY_REQUIRED",
  );
  assert.equal(store.records.get("operator-1")?.lockToken, secondToken);
  assert.equal(store.records.get("operator-1")?.status, "ACTIVE");

  releaseSecond.resolve();
  await secondOwner;
  assert.equal(store.records.get("operator-1")?.status, "DEACTIVATING");
  assert.equal(store.records.get("operator-1")?.lockToken, undefined);
});

test("legacy locks without expiration are not taken over based on age alone", async () => {
  const store = new MemoryLifecycleStore();
  store.records.set("operator-legacy", {
    status: "DEACTIVATING",
    lockToken: "legacy-owner",
    lockFence: 3,
  });
  const runner = createOperatorLockRunner({ store });

  await assert.rejects(
    runner(
      ["operator-legacy"],
      async () => undefined,
      ["DEACTIVATING", "DEACTIVATED"],
    ),
    (error: unknown) =>
      error instanceof AppError && error.statusCode === 409,
  );
  assert.equal(
    store.records.get("operator-legacy")?.lockToken,
    "legacy-owner",
  );
});

test("fenced lifecycle writes report unavailable transaction support", async () => {
  const store = new MemoryLifecycleStore();
  store.runInTransaction = async () => {
    throw Object.assign(new Error("Transaction numbers are only allowed"), {
      code: 20,
    });
  };
  const runner = createOperatorLockRunner({ store });

  await assert.rejects(
    runner(["operator-transaction"], async (lock) =>
      lock.setStatus("DEACTIVATING"),
    ),
    (error: unknown) =>
      error instanceof AppError &&
      error.statusCode === 503 &&
      error.code === "OPERATOR_LIFECYCLE_TRANSACTIONS_REQUIRED",
  );
});
