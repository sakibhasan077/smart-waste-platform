import { randomUUID } from "node:crypto";
import mongoose, { type ClientSession } from "mongoose";
import AppError from "../../errors/AppError.js";
import OperatorLifecycleModel, {
  type OperatorLifecycleStatus,
} from "./operator-lifecycle.model.js";

const DEFAULT_LEASE_DURATION_MS = 30_000;

export interface OperatorLifecycleLock {
  id: string;
  token: string;
  fence: number;
}

export interface OperatorLifecycleLockStore {
  ensure(operatorId: string): Promise<void>;
  acquire(input: {
    lock: OperatorLifecycleLock;
    allowedStatuses: OperatorLifecycleStatus[];
    now: Date;
    leaseExpiresAt: Date;
  }): Promise<number | null>;
  renew(input: {
    lock: OperatorLifecycleLock;
    now: Date;
    leaseExpiresAt: Date;
  }): Promise<boolean>;
  runInTransaction<T>(
    operation: (session?: ClientSession) => Promise<T>,
  ): Promise<T>;
  fence(input: {
    lock: OperatorLifecycleLock;
    session?: ClientSession;
    now: Date;
    leaseExpiresAt: Date;
  }): Promise<boolean>;
  setStatus(input: {
    lock: OperatorLifecycleLock;
    status: OperatorLifecycleStatus;
    session?: ClientSession;
    now: Date;
  }): Promise<boolean>;
  release(input: {
    lock: OperatorLifecycleLock;
    now: Date;
  }): Promise<boolean>;
}

export interface OperatorLockContext {
  assertOwned(): Promise<void>;
  setStatus(status: OperatorLifecycleStatus): Promise<void>;
  runFenced<T>(
    operation: (session?: ClientSession) => Promise<T>,
  ): Promise<T>;
}

export interface OperatorLockRunnerOptions {
  store?: OperatorLifecycleLockStore;
  now?: () => Date;
  leaseDurationMs?: number;
  heartbeatIntervalMs?: number;
}

const isDuplicateKeyError = (error: unknown): boolean =>
  typeof error === "object" &&
  error !== null &&
  "code" in error &&
  (error as { code?: unknown }).code === 11000;

const requiresTransactions = (error: unknown): boolean => {
  if (typeof error !== "object" || error === null) return false;
  const candidate = error as { code?: unknown; message?: unknown };
  return (
    candidate.code === 20 ||
    candidate.code === 303 ||
    (typeof candidate.message === "string" &&
      /transactions are not supported|transaction numbers are only allowed/i.test(
        candidate.message,
      ))
  );
};

const mongoStore: OperatorLifecycleLockStore = {
  ensure: async (operatorId) => {
    try {
      await OperatorLifecycleModel.updateOne(
        { _id: operatorId },
        { $setOnInsert: { status: "ACTIVE", lockFence: 0 } },
        { upsert: true },
      ).exec();
    } catch (error) {
      if (!isDuplicateKeyError(error)) throw error;
    }
  },

  acquire: async ({ lock, allowedStatuses, now, leaseExpiresAt }) => {
    const record = await OperatorLifecycleModel.findOneAndUpdate(
      {
        _id: lock.id,
        status: { $in: allowedStatuses },
        $or: [
          { lockToken: { $exists: false } },
          { lockExpiresAt: { $lte: now } },
        ],
      },
      {
        $set: {
          lockToken: lock.token,
          lockStartedAt: now,
          lockExpiresAt: leaseExpiresAt,
        },
        $inc: { lockFence: 1 },
      },
      { new: true },
    )
      .select("lockFence")
      .lean()
      .exec();
    return typeof record?.lockFence === "number" ? record.lockFence : null;
  },

  renew: async ({ lock, now, leaseExpiresAt }) => {
    const result = await OperatorLifecycleModel.updateOne(
      {
        _id: lock.id,
        lockToken: lock.token,
        lockFence: lock.fence,
        lockExpiresAt: { $gt: now },
      },
      { $set: { lockExpiresAt: leaseExpiresAt } },
    ).exec();
    return result.matchedCount === 1;
  },

  runInTransaction: async <T>(
    operation: (session?: ClientSession) => Promise<T>,
  ): Promise<T> => {
    const session = await mongoose.startSession();
    try {
      let result!: T;
      await session.withTransaction(async () => {
        result = await operation(session);
      });
      return result;
    } finally {
      await session.endSession();
    }
  },

  fence: async ({ lock, session, now, leaseExpiresAt }) => {
    const result = await OperatorLifecycleModel.updateOne(
      {
        _id: lock.id,
        lockToken: lock.token,
        lockFence: lock.fence,
        lockExpiresAt: { $gt: now },
      },
      { $set: { lockExpiresAt: leaseExpiresAt } },
      { session },
    ).exec();
    return result.matchedCount === 1;
  },

  setStatus: async ({ lock, status, session, now }) => {
    const result = await OperatorLifecycleModel.updateOne(
      {
        _id: lock.id,
        lockToken: lock.token,
        lockFence: lock.fence,
        lockExpiresAt: { $gt: now },
      },
      { $set: { status } },
      { session },
    ).exec();
    return result.matchedCount === 1;
  },

  release: async ({ lock, now }) => {
    const result = await OperatorLifecycleModel.updateOne(
      {
        _id: lock.id,
        lockToken: lock.token,
        lockFence: lock.fence,
        lockExpiresAt: { $gt: now },
      },
      {
        $unset: {
          lockToken: 1,
          lockStartedAt: 1,
          lockExpiresAt: 1,
        },
      },
    ).exec();
    return result.matchedCount === 1;
  },
};

export const createOperatorLockRunner = (
  options: OperatorLockRunnerOptions = {},
) => {
  const store = options.store ?? mongoStore;
  const nowProvider = options.now ?? (() => new Date());
  const leaseDurationMs =
    options.leaseDurationMs ?? DEFAULT_LEASE_DURATION_MS;
  const heartbeatIntervalMs =
    options.heartbeatIntervalMs ?? Math.max(1_000, Math.floor(leaseDurationMs / 3));

  return async <T>(
    operatorIds: string[],
    operation: (context: OperatorLockContext) => Promise<T>,
    allowedStatuses: OperatorLifecycleStatus[] = ["ACTIVE"],
  ): Promise<T> => {
    const ids = [...new Set(operatorIds)].sort();
    const acquired: OperatorLifecycleLock[] = [];
    let lostLock = false;
    let heartbeatRunning = false;
    let activeFencedOperations = 0;

    const renewLeases = async (): Promise<void> => {
      if (heartbeatRunning || activeFencedOperations > 0 || lostLock) return;
      heartbeatRunning = true;
      try {
        for (const lock of acquired) {
          const now = nowProvider();
          const renewed = await store.renew({
            lock,
            now,
            leaseExpiresAt: new Date(now.getTime() + leaseDurationMs),
          });
          if (!renewed) {
            lostLock = true;
            return;
          }
        }
      } catch {
        lostLock = true;
      } finally {
        heartbeatRunning = false;
      }
    };

    try {
      for (const id of ids) {
        await store.ensure(id);
        const now = nowProvider();
        const token = randomUUID();
        const lock: OperatorLifecycleLock = {
          id,
          token,
          fence: 0,
        };
        const fence = await store.acquire({
          lock,
          allowedStatuses,
          now,
          leaseExpiresAt: new Date(now.getTime() + leaseDurationMs),
        });
        if (fence === null) {
          throw new AppError(
            409,
            "Operator is being deactivated or has an active conflicting operation",
            { code: "OPERATOR_LIFECYCLE_CONFLICT" },
          );
        }
        acquired.push({ ...lock, fence });
      }

      const heartbeat = setInterval(() => {
        void renewLeases();
      }, heartbeatIntervalMs);
      heartbeat.unref();

      try {
        const context: OperatorLockContext = {
          assertOwned: async () => {
            if (lostLock) {
              throw new AppError(409, "Operator lifecycle lock was lost", {
                code: "OPERATOR_LIFECYCLE_CONFLICT",
              });
            }
            for (const lock of acquired) {
              const now = nowProvider();
              const owned = await store.renew({
                lock,
                now,
                leaseExpiresAt: new Date(now.getTime() + leaseDurationMs),
              });
              if (!owned) {
                lostLock = true;
                throw new AppError(409, "Operator lifecycle lock was lost", {
                  code: "OPERATOR_LIFECYCLE_CONFLICT",
                });
              }
            }
          },
          runFenced: async <R>(
            fencedOperation: (session?: ClientSession) => Promise<R>,
          ): Promise<R> => {
            if (lostLock) {
              throw new AppError(409, "Operator lifecycle lock was lost", {
                code: "OPERATOR_LIFECYCLE_CONFLICT",
              });
            }
            activeFencedOperations += 1;
            try {
              return await store.runInTransaction(async (session) => {
                for (const lock of acquired) {
                  const now = nowProvider();
                  const fenced = await store.fence({
                    lock,
                    session,
                    now,
                    leaseExpiresAt: new Date(now.getTime() + leaseDurationMs),
                  });
                  if (!fenced) {
                    throw new AppError(
                      409,
                      "Operator lifecycle lock was lost",
                      { code: "OPERATOR_LIFECYCLE_CONFLICT" },
                    );
                  }
                }
                return fencedOperation(session);
              });
            } catch (error) {
              if (requiresTransactions(error)) {
                throw new AppError(
                  503,
                  "Operator lifecycle mutations require MongoDB replica-set or sharded transaction support",
                  { code: "OPERATOR_LIFECYCLE_TRANSACTIONS_REQUIRED" },
                );
              }
              throw error;
            } finally {
              activeFencedOperations -= 1;
            }
          },
          setStatus: async (status) => {
            const lock = acquired[acquired.length - 1];
            if (!lock) throw new Error("Operator lifecycle lock is not held");
            await context.runFenced(async (session) => {
              const updated = await store.setStatus({
                lock,
                status,
                session,
                now: nowProvider(),
              });
              if (!updated) {
                throw new AppError(409, "Operator lifecycle lock was lost", {
                  code: "OPERATOR_LIFECYCLE_CONFLICT",
                });
              }
            });
          },
        };
        return await operation(context);
      } finally {
        clearInterval(heartbeat);
      }
    } finally {
      let releaseFailure: unknown;
      for (const lock of acquired.reverse()) {
        try {
          const released = await store.release({ lock, now: nowProvider() });
          if (!released && releaseFailure === undefined) {
            releaseFailure = new Error("Operator lifecycle lock release failed");
          }
        } catch (error) {
          releaseFailure ??= error;
        }
      }
      if (releaseFailure !== undefined) {
        throw new AppError(
          503,
          "Operator lifecycle operation completed or failed but its lock could not be released; retry after lease expiry.",
          { code: "OPERATOR_LIFECYCLE_RECOVERY_REQUIRED" },
        );
      }
    }
  };
};

export const withOperatorLocks = createOperatorLockRunner();
