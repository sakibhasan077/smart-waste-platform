import mongoose, { Schema } from "mongoose";
import { SUBMISSION_STATUSES } from "./collection-request.constants.js";
import type { RequestSubmission } from "./collection-request.interface.js";

const requestSubmissionSchema = new Schema<RequestSubmission>(
  {
    customerId: {
      type: String,
      required: true,
      trim: true,
    },
    idempotencyKey: {
      type: String,
      required: true,
      trim: true,
    },
    fingerprint: {
      type: String,
      required: true,
    },
    status: {
      type: String,
      required: true,
      enum: SUBMISSION_STATUSES,
      default: "PROCESSING",
    },
    lockToken: {
      type: String,
      required: true,
    },
    attemptRequestId: {
      type: Schema.Types.ObjectId,
      required: true,
    },
    lockedAt: {
      type: Date,
      required: true,
    },
    leaseExpiresAt: {
      type: Date,
      required: true,
    },
    lastFenceCheckAt: {
      type: Date,
      required: false,
    },
    commitToken: {
      type: String,
      required: false,
    },
    committedAt: {
      type: Date,
      required: false,
    },
    completedRequestId: {
      type: Schema.Types.ObjectId,
      required: false,
    },
  },
  {
    collection: "requestSubmissions",
    timestamps: true,
  },
);

requestSubmissionSchema.index(
  { customerId: 1, idempotencyKey: 1 },
  { unique: true, name: "unique_submission_customer_idempotency" },
);

requestSubmissionSchema.index(
  { attemptRequestId: 1 },
  { name: "submission_attempt_request" },
);

requestSubmissionSchema.index(
  { status: 1, leaseExpiresAt: 1 },
  { name: "submission_status_lease" },
);

const RequestSubmissionModel =
  mongoose.models.RequestSubmission ??
  mongoose.model<RequestSubmission>(
    "RequestSubmission",
    requestSubmissionSchema,
  );

export default RequestSubmissionModel;
