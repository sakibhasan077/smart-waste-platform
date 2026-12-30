import AppError from "../../errors/AppError.js";
import { uploadImageToImgBB } from "../../services/imgbb.service.js";
import {
  ERROR_CODES,
  SUPPORTED_IMAGE_MIME_TYPES,
} from "./collection-request.constants.js";
import type {
  AuthenticatedCustomer,
  UploadWasteImageResult,
  WasteImage,
  WasteImageRecord,
} from "./collection-request.interface.js";
import WasteImageModel from "./waste-image.model.js";

export interface UploadWasteImageDependencies {
  uploadImage: (imageBuffer: Buffer) => Promise<string>;
  saveImage: (image: WasteImage) => Promise<WasteImageRecord>;
}

const isSupportedMimeType = (
  value: string,
): value is (typeof SUPPORTED_IMAGE_MIME_TYPES)[number] =>
  (SUPPORTED_IMAGE_MIME_TYPES as readonly string[]).includes(value);

const isSecureImageUrl = (value: string): boolean => {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password;
  } catch {
    return false;
  }
};

const defaultDependencies: UploadWasteImageDependencies = {
  uploadImage: uploadImageToImgBB,
  saveImage: (image) =>
    WasteImageModel.create(image) as unknown as Promise<WasteImageRecord>,
};

export const createUploadWasteImageService = (
  dependencies: UploadWasteImageDependencies = defaultDependencies,
) => {
  return async (
    customer: AuthenticatedCustomer,
    imageBuffer: Buffer,
    mimeType: string,
  ): Promise<UploadWasteImageResult> => {
    if (typeof customer?.id !== "string" || !customer.id.trim()) {
      throw new AppError(401, "Authentication required", {
        code: ERROR_CODES.AUTH_REQUIRED,
      });
    }
    if (!Buffer.isBuffer(imageBuffer) || imageBuffer.length === 0) {
      throw new AppError(400, "Image file is required", {
        code: ERROR_CODES.VALIDATION_ERROR,
      });
    }
    if (!isSupportedMimeType(mimeType)) {
      throw new AppError(
        400,
        "Only JPEG, PNG, and WebP images are supported",
        { code: ERROR_CODES.VALIDATION_ERROR },
      );
    }

    let imageUrl: string;
    try {
      imageUrl = await dependencies.uploadImage(imageBuffer);
    } catch (error) {
      if (error instanceof AppError) {
        throw error;
      }
      throw new AppError(502, "Image hosting service is unavailable", {
        code: "IMAGE_HOST_UNAVAILABLE",
      });
    }

    if (!isSecureImageUrl(imageUrl)) {
      throw new AppError(
        502,
        "Image hosting service returned an invalid image URL",
        { code: "IMAGE_HOST_INVALID_RESPONSE" },
      );
    }

    let saved: WasteImageRecord;
    try {
      saved = await dependencies.saveImage({
        ownerId: customer.id.trim(),
        url: imageUrl,
        mimeType,
        sizeBytes: imageBuffer.byteLength,
        status: "AVAILABLE",
      });
    } catch (error) {
      if (error instanceof AppError) {
        throw error;
      }
      throw new AppError(500, "Failed to save uploaded image", {
        code: ERROR_CODES.INTERNAL_ERROR,
      });
    }

    return {
      imageId: String(saved._id),
      url: saved.url,
      mimeType: saved.mimeType,
      sizeBytes: saved.sizeBytes,
    };
  };
};

export const uploadWasteImage = createUploadWasteImageService();
