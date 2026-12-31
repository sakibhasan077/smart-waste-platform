import mongoose, { Schema } from "mongoose";

export type OperatorLifecycleStatus =
  | "ACTIVE"
  | "DEACTIVATING"
  | "DEACTIVATED";

export interface OperatorLifecycleRecord {
  _id: string;
  status: OperatorLifecycleStatus;
  lockToken?: string;
  lockStartedAt?: Date;
  lockExpiresAt?: Date;
  lockFence: number;
}

const operatorLifecycleSchema = new Schema<OperatorLifecycleRecord>(
  {
    _id: { type: String, required: true },
    status: {
      type: String,
      required: true,
      enum: ["ACTIVE", "DEACTIVATING", "DEACTIVATED"],
      default: "ACTIVE",
    },
    lockToken: { type: String },
    lockStartedAt: { type: Date },
    lockExpiresAt: { type: Date },
    lockFence: { type: Number, required: true, default: 0 },
  },
  { collection: "operatorLifecycle", versionKey: false },
);

const OperatorLifecycleModel =
  mongoose.models.OperatorLifecycle ??
  mongoose.model<OperatorLifecycleRecord>(
    "OperatorLifecycle",
    operatorLifecycleSchema,
  );

export default OperatorLifecycleModel;
