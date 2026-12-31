import mongoose, { Schema } from "mongoose";
import {
  CURRENCY,
  INITIAL_PAYMENT_STATUS,
  INITIAL_REQUEST_STATUS,
  ITEM_DESCRIPTION_MAX_LENGTH,
  MAX_CATEGORIES_PER_REQUEST,
  MAX_WEIGHT_KG,
  MIN_WEIGHT_KG,
  PAYMENT_STATUSES,
  PICKUP_ADDRESS_MAX_LENGTH,
  REQUEST_STATUSES,
  TIME_SLOT_VALUES,
  ADDITIONAL_INSTRUCTIONS_MAX_LENGTH,
  IDEMPOTENCY_KEY_MAX_LENGTH,
  ASSIGNMENT_ACTIONS,
} from "./collection-request.constants.js";
import type { CollectionRequest } from "./collection-request.interface.js";

const isSecureImageUrl = (value: string): boolean => {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password;
  } catch {
    return false;
  }
};

const customerSnapshotSchema = new Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    email: {
      type: String,
      required: true,
      trim: true,
    },
    phoneNumber: {
      type: String,
      trim: true,
    },
  },
  { _id: false },
);

const serviceAreaSnapshotSchema = new Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    cityOrDistrict: {
      type: String,
      required: true,
      trim: true,
    },
  },
  { _id: false },
);

const requestItemSchema = new Schema(
  {
    categoryId: {
      type: String,
      required: true,
      trim: true,
    },
    categoryName: {
      type: String,
      required: true,
      trim: true,
    },
    pricePerKg: {
      type: Number,
      required: true,
      validate: {
        validator: (value: number) => Number.isFinite(value) && value > 0,
        message: "pricePerKg must be a positive number",
      },
    },
    estimatedWeight: {
      type: Number,
      required: true,
      min: [MIN_WEIGHT_KG, "estimatedWeight is below the minimum"],
      max: [MAX_WEIGHT_KG, "estimatedWeight exceeds the maximum"],
    },
    lineSubtotal: {
      type: String,
      required: true,
      trim: true,
    },
    description: {
      type: String,
      trim: true,
      maxlength: ITEM_DESCRIPTION_MAX_LENGTH,
    },
    imageId: {
      type: String,
      trim: true,
    },
    imageUrl: {
      type: String,
      trim: true,
      validate: {
        validator: (value: string) => isSecureImageUrl(value),
        message: "imageUrl must be a valid HTTPS URL",
      },
    },
  },
  { _id: false },
);

const assignmentHistorySchema = new Schema(
  {
    action: { type: String, required: true, enum: ASSIGNMENT_ACTIONS },
    previousOperatorId: { type: String, default: null },
    operatorId: { type: String, default: null },
    changedBy: { type: String, required: true, trim: true },
    reason: { type: String, default: null, trim: true, maxlength: 500 },
    createdAt: { type: Date, required: true },
  },
  { _id: false },
);

const rejectionSchema = new Schema(
  {
    reason: { type: String, required: true, trim: true, maxlength: 500 },
    rejectedBy: { type: String, required: true, trim: true },
    rejectedAt: { type: Date, required: true },
  },
  { _id: false },
);

const notificationOutboxSchema = new Schema(
  {
    eventKey: { type: String, required: true, trim: true },
    recipientId: { type: String, required: true, trim: true },
    type: { type: String, required: true, trim: true },
    title: { type: String, required: true, trim: true },
    message: { type: String, required: true, trim: true },
    createdAt: { type: Date, required: true },
    deliveredAt: { type: Date },
    attempts: { type: Number, required: true, default: 0, min: 0 },
    nextRetryAt: { type: Date },
    claimToken: { type: String },
    claimExpiresAt: { type: Date },
  },
  { _id: false },
);

const collectionRequestSchema = new Schema<CollectionRequest>(
  {
    requestNumber: {
      type: String,
      required: true,
      trim: true,
      match: /^ECO-\d{8}-\d{4,}$/,
    },
    customerId: {
      type: String,
      required: true,
      trim: true,
    },
    customerSnapshot: {
      type: customerSnapshotSchema,
      required: true,
    },
    serviceAreaId: {
      type: String,
      required: true,
      trim: true,
    },
    serviceAreaSnapshot: {
      type: serviceAreaSnapshotSchema,
      required: true,
    },
    items: {
      type: [requestItemSchema],
      required: true,
      validate: {
        validator: (items: unknown[]) =>
          Array.isArray(items) &&
          items.length >= 1 &&
          items.length <= MAX_CATEGORIES_PER_REQUEST,
        message: `items must contain between 1 and ${MAX_CATEGORIES_PER_REQUEST} categories`,
      },
    },
    pickupAddress: {
      type: String,
      required: true,
      trim: true,
      maxlength: PICKUP_ADDRESS_MAX_LENGTH,
    },
    preferredPickupDate: {
      type: String,
      required: true,
      trim: true,
      match: /^\d{4}-\d{2}-\d{2}$/,
    },
    preferredTimeSlot: {
      type: String,
      required: true,
      enum: TIME_SLOT_VALUES,
    },
    additionalInstructions: {
      type: String,
      trim: true,
      maxlength: ADDITIONAL_INSTRUCTIONS_MAX_LENGTH,
    },
    requestStatus: {
      type: String,
      required: true,
      enum: REQUEST_STATUSES,
      default: INITIAL_REQUEST_STATUS,
    },
    paymentStatus: {
      type: String,
      required: true,
      enum: PAYMENT_STATUSES,
      default: INITIAL_PAYMENT_STATUS,
    },
    operatorId: {
      type: String,
      default: null,
    },
    assignmentHistory: {
      type: [assignmentHistorySchema],
      default: [],
    },
    rejection: {
      type: rejectionSchema,
      default: null,
    },
    collectionStartedAt: {
      type: Date,
      default: null,
    },
    notificationOutbox: {
      type: [notificationOutboxSchema],
      default: [],
      select: false,
    },
    estimatedFee: {
      type: Number,
      required: true,
      min: 0,
    },
    currency: {
      type: String,
      required: true,
      enum: [CURRENCY],
      default: CURRENCY,
    },
    idempotencyKey: {
      type: String,
      required: true,
      trim: true,
      maxlength: IDEMPOTENCY_KEY_MAX_LENGTH,
    },
  },
  {
    collection: "collectionRequests",
    timestamps: true,
  },
);

collectionRequestSchema.index(
  { requestNumber: 1 },
  { unique: true, name: "unique_request_number" },
);

collectionRequestSchema.index(
  { operatorId: 1, requestStatus: 1 },
  { name: "request_operator_status" },
);

collectionRequestSchema.index(
  { customerId: 1, idempotencyKey: 1 },
  { unique: true, name: "unique_customer_idempotency" },
);

collectionRequestSchema.index(
  { customerId: 1, createdAt: -1 },
  { name: "request_customer_created" },
);

collectionRequestSchema.index(
  { requestStatus: 1, paymentStatus: 1, createdAt: -1 },
  { name: "request_status_payment_created" },
);

collectionRequestSchema.index(
  { createdAt: -1, _id: -1 },
  { name: "request_created_id" },
);

const CollectionRequestModel =
  mongoose.models.CollectionRequest ??
  mongoose.model<CollectionRequest>(
    "CollectionRequest",
    collectionRequestSchema,
  );

export default CollectionRequestModel;
