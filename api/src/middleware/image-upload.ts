import type { RequestHandler } from "express";
import multer from "multer";
import AppError from "../errors/AppError.js";
import catchAsync from "../utils/catchAsync.js";
import { detectSupportedImageType } from "../utils/image-file.js";

const maxImageSizeBytes = 5 * 1024 * 1024;
const parseImage = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: maxImageSizeBytes,
    files: 1,
  },
}).single("image");

const createImageUpload = (required: boolean): RequestHandler => {
  const validateImageSignature: RequestHandler = catchAsync(
    async (req, _res, next) => {
      if (!req.file) {
        if (required) {
          throw new AppError(400, "Image file is required");
        }
        next();
        return;
      }

      const detectedType = await detectSupportedImageType(req.file.buffer);
      if (!detectedType) {
        throw new AppError(400, "Only JPEG, PNG, and WebP images are supported");
      }

      req.file.mimetype = detectedType.mime;
      next();
    },
  );

  return (req, res, next) => {
  parseImage(req, res, (error: unknown) => {
    if (error instanceof multer.MulterError) {
      if (error.code === "LIMIT_FILE_SIZE") {
        return next(new AppError(413, "Image exceeds the 5 MB size limit"));
      }

      return next(new AppError(400, "Invalid image upload"));
    }

    if (error instanceof Error) {
      return next(new AppError(400, "Invalid image upload"));
    }

    if (error) {
      return next(error);
    }

    validateImageSignature(req, res, next);
  });
};
};

export const imageUpload: RequestHandler = createImageUpload(true);
export const optionalImageUpload: RequestHandler = createImageUpload(false);
