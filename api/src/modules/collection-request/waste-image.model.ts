import mongoose, { Schema } from "mongoose";
import {
  IMAGE_STATUSES,
  SUPPORTED_IMAGE_MIME_TYPES,
} from "./collection-request.constants.js";
import type { WasteImage } from "./collection-request.interface.js";

const wasteImageSchema = new Schema<WasteImage>(
  {
    ownerId: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    url: {
      type: String,
      required: true,
      trim: true,
      validate: {
        validator: (value: string) => {
          try {
            const url = new URL(value);
            return (
              url.protocol === "https:" && !url.username && !url.password
            );
          } catch {
            return false;
          }
        },
        message: "url must be a valid HTTPS URL",
      },
    },
    mimeType: {
      type: String,
      required: true,
      enum: SUPPORTED_IMAGE_MIME_TYPES,
    },
    sizeBytes: {
      type: Number,
      required: true,
      min: 1,
      max: 5 * 1024 * 1024,
    },
    status: {
      type: String,
      required: true,
      enum: IMAGE_STATUSES,
      default: "AVAILABLE",
    },
    requestId: {
      type: Schema.Types.ObjectId,
      required: false,
    },
  },
  {
    collection: "wasteImages",
    timestamps: true,
  },
);

wasteImageSchema.index(
  { ownerId: 1, status: 1 },
  { name: "image_owner_status" },
);

wasteImageSchema.index(
  { requestId: 1, status: 1 },
  { name: "image_request_status" },
);

wasteImageSchema.index(
  { ownerId: 1, createdAt: -1 },
  { name: "image_owner_created" },
);

const WasteImageModel =
  mongoose.models.WasteImage ??
  mongoose.model<WasteImage>("WasteImage", wasteImageSchema);

export default WasteImageModel;
