export interface NotificationOutboxWorker {
  start(): void;
  stop(): Promise<void>;
}

export const createNotificationOutboxWorker = (
  processBatch: () => Promise<number>,
  intervalMs = 5_000,
): NotificationOutboxWorker => {
  let timer: NodeJS.Timeout | undefined;
  let inFlight: Promise<void> | undefined;

  const runBatch = (): Promise<void> => {
    if (inFlight) return inFlight;
    inFlight = processBatch()
      .then(() => undefined)
      .catch((error: unknown) => {
        console.error("Notification outbox worker batch failed", {
          errorName: error instanceof Error ? error.name : "UnknownError",
        });
      })
      .finally(() => {
        inFlight = undefined;
      });
    return inFlight;
  };

  return {
    start: () => {
      if (timer) return;
      void runBatch();
      timer = setInterval(() => {
        void runBatch();
      }, intervalMs);
      timer.unref();
    },
    stop: async () => {
      if (timer) {
        clearInterval(timer);
        timer = undefined;
      }
      await inFlight;
    },
  };
};
