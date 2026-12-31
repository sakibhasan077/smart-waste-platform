import assert from "node:assert/strict";
import test from "node:test";
import { Types } from "mongoose";
import CollectionRequestModel from "./collection-request.model.js";
import { createCollectionRequestRepository } from "./collection-request.repository.js";

test("schedule repository updates only an APPROVED request with its current Operator", async () => {
  const requestId = "0000000000000000000000d1";
  const operatorId = "operator-1";
  const updatedRequest = {
    _id: new Types.ObjectId(requestId),
    requestStatus: "SCHEDULED",
    operatorId,
    preferredPickupDate: "2027-01-15",
    preferredTimeSlot: "MORNING",
    paymentStatus: "UNPAID",
  };
  const original = CollectionRequestModel.findOneAndUpdate;
  let captured:
    | {
        filter: Record<string, unknown>;
        update: Record<string, unknown>;
        options: Record<string, unknown>;
      }
    | undefined;

  CollectionRequestModel.findOneAndUpdate = ((
    filter: unknown,
    update: unknown,
    options: unknown,
  ) => {
    captured = {
      filter: filter as Record<string, unknown>,
      update: update as Record<string, unknown>,
      options: options as Record<string, unknown>,
    };
    const query = {
      lean: () => query,
      select: () => query,
      exec: async () => updatedRequest,
    };
    return query as unknown as ReturnType<
      typeof CollectionRequestModel.findOneAndUpdate
    >;
  }) as typeof CollectionRequestModel.findOneAndUpdate;

  try {
    const request = await createCollectionRequestRepository().scheduleRequest({
      requestId,
      operatorId,
    });

    assert.equal(String(request?._id), requestId);
    assert.deepEqual(captured?.filter, {
      _id: requestId,
      requestStatus: "APPROVED",
      operatorId,
    });
    assert.deepEqual(captured?.update, {
      $set: { requestStatus: "SCHEDULED" },
    });
    assert.equal(captured?.options.new, true);
    assert.equal(captured?.options.runValidators, true);
  } finally {
    CollectionRequestModel.findOneAndUpdate = original;
  }
});


test("findRequestByIdForCustomer scopes by customer and invalid id returns null", async () => {
  const original = CollectionRequestModel.findOne;
  let captured;
  CollectionRequestModel.findOne = ((filter: unknown) => {
    captured = filter;
    return { lean: () => ({ exec: async () => null }) };
  }) as typeof CollectionRequestModel.findOne;
  try {
    const repo = createCollectionRequestRepository();
    const result = await repo.findRequestByIdForCustomer("0000000000000000000000d1", "customer-1");
    assert.equal(result, null);
    assert.deepEqual(captured, { _id: "0000000000000000000000d1", customerId: "customer-1" });
    const invalid = await repo.findRequestByIdForCustomer("bad-id", "customer-1");
    assert.equal(invalid, null);
  } finally {
    CollectionRequestModel.findOne = original;
  }
});

test("findRequestByIdForOperator scopes by current operator and invalid id returns null", async () => {
  const original = CollectionRequestModel.findOne;
  let captured;
  CollectionRequestModel.findOne = ((filter: unknown) => {
    captured = filter;
    return { lean: () => ({ exec: async () => null }) };
  }) as typeof CollectionRequestModel.findOne;
  try {
    const repo = createCollectionRequestRepository();
    const result = await repo.findRequestByIdForOperator("0000000000000000000000d2", "operator-1");
    assert.equal(result, null);
    assert.deepEqual(captured, { _id: "0000000000000000000000d2", operatorId: "operator-1" });
    const invalid = await repo.findRequestByIdForOperator("bad-id", "operator-1");
    assert.equal(invalid, null);
  } finally {
    CollectionRequestModel.findOne = original;
  }
});
