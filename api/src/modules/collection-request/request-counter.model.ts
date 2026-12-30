import mongoose, { Schema } from "mongoose";

export interface RequestCounter {
  _id: string;
  sequence: number;
  updatedAt?: Date;
}

const requestCounterSchema = new Schema<RequestCounter>(
  {
    _id: {
      type: String,
      required: true,
    },
    sequence: {
      type: Number,
      required: true,
      default: 0,
      min: 0,
      validate: {
        validator: (value: number) => Number.isSafeInteger(value) && value >= 0,
        message: "sequence must be a non-negative integer",
      },
    },
  },
  {
    collection: "requestCounters",
    versionKey: false,
    timestamps: true,
  },
);

const RequestCounterModel =
  mongoose.models.RequestCounter ??
  mongoose.model<RequestCounter>("RequestCounter", requestCounterSchema);

export default RequestCounterModel;
