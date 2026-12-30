# Collection Request Idempotency Recovery Runbook

## Purpose

`RequestSubmission` reservations use a commit-ownership gate (`commitToken`) to prevent a stale worker from allocating a request number or inserting a collection request after losing its lease. `takeoverSubmission` requires `commitToken` to be absent, so an expired reservation that already has a `commitToken` is never taken over automatically.

This creates one intentional manual-recovery case: an API worker crashes **after** `claimInsertOwnership` sets `commitToken` but **before** it inserts the request and completes the reservation. The reservation remains `PROCESSING` with a matching `commitToken` and an expired `leaseExpiresAt`, and subsequent submissions with that idempotency key return `409 REQUEST_IN_PROGRESS`.

Do not remove `commitToken` or rotate `lockToken` while the original worker process might still be running. Doing so would reopen the stale-worker insertion race.

## 1. Inspect the stuck reservation

Replace the placeholders with the affected `customerId` and `idempotencyKey` (the `Idempotency-Key` value sent by the client).

```js
// mongosh, database: eco-cycle
const customerId = "<customerId>";
const idempotencyKey = "<idempotencyKey>";

const submission = db.requestSubmissions.findOne({ customerId, idempotencyKey });
printjson(submission);
```

A stuck commit-owned reservation has all of the following:

- `status: "PROCESSING"`
- `commitToken` present and equal to `lockToken`
- `leaseExpiresAt` in the past
- No request inserted for its `attemptRequestId`

Before continuing, confirm that the API process that owned `submission.attemptRequestId` / `submission.lockToken` is stopped or has been drained/restarted. A live worker still holding the same lock token must be allowed to finish or fail on its own.

## 2. Check whether the collection request was already inserted

The request is inserted with `_id = submission.attemptRequestId`, and the idempotency unique index also allows lookup by customer/key.

```js
const insertedById = db.collectionRequests.findOne({
  _id: submission.attemptRequestId,
});
const insertedByKey = db.collectionRequests.findOne({
  customerId,
  idempotencyKey,
});
printjson({ insertedById, insertedByKey });
```

### Case A — A collection request exists

Do **not** release its images or delete the reservation. Finalize the reservation only if its current ownership still matches the values inspected above:

```js
const request = insertedById ?? insertedByKey;
if (!request) throw new Error("No inserted request found");

const result = db.requestSubmissions.updateOne(
  {
    customerId,
    idempotencyKey,
    status: "PROCESSING",
    lockToken: submission.lockToken,
    commitToken: submission.lockToken,
  },
  {
    $set: {
      status: "COMPLETED",
      completedRequestId: request._id,
      updatedAt: new Date(),
    },
  },
);
printjson(result); // require matchedCount === 1 and modifiedCount === 1
```

If the update matches zero documents, stop and re-inspect the reservation; its ownership changed and this runbook no longer applies. Images claimed under `requestId = submission.attemptRequestId` remain `CLAIMED` and now belong to the inserted request. Retrying the original client request with the same idempotency key will replay the completed request.

### Case B — No collection request exists

Only after confirming the original worker is stopped and both lookups return no request:

1. Release only images claimed by this exact attempt:

```js
const imageResult = db.wasteImages.updateMany(
  {
    ownerId: customerId,
    requestId: submission.attemptRequestId,
    status: "CLAIMED",
  },
  {
    $set: { status: "AVAILABLE" },
    $unset: { requestId: 1 },
  },
);
printjson(imageResult);
```

2. Delete the reservation using its exact current ownership fields:

```js
const deleteResult = db.requestSubmissions.deleteOne({
  customerId,
  idempotencyKey,
  status: "PROCESSING",
  lockToken: submission.lockToken,
  commitToken: submission.lockToken,
});
printjson(deleteResult); // require deletedCount === 1
```

If `deletedCount` is not `1`, stop and re-inspect. A later submission with the same idempotency key can then create a fresh reservation and request. Request numbers already allocated before the crash may leave gaps in the daily sequence; that is expected and safe because request numbers only need to be unique.

## Safety rules

- Never clear another worker's `commitToken`, and never run `updateOne`/`deleteOne` without matching the exact observed `lockToken` and `commitToken`.
- Never delete or release images when an inserted request exists for `attemptRequestId`.
- Never rotate `lockToken` or unset `commitToken` to make a stuck reservation take over automatically; recover it explicitly using the steps above.
- Re-check reservation state immediately before each write, and record the incident action in operational logs or change notes.
