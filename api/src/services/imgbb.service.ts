import AppError from "../errors/AppError.js";
import env from "../config/env.js";
import { detectSupportedImageType } from "../utils/image-file.js";

const uploadEndpoint = "https://api.imgbb.com/1/upload";

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null;

export const uploadImageToImgBB = async (imageBuffer: Buffer): Promise<string> => {
  const apiKey = env.IMGBB_API_KEY?.trim();
  if (!apiKey) {
    throw new AppError(503, "Image hosting is not configured");
  }

  const detectedType = await detectSupportedImageType(imageBuffer);
  if (!detectedType) {
    throw new AppError(400, "Only JPEG, PNG, and WebP images are supported");
  }

  const formData = new FormData();
  const imageBytes = new Uint8Array(imageBuffer.byteLength);
  imageBytes.set(imageBuffer);
  formData.append(
    "image",
    new Blob([imageBytes], { type: detectedType.mime }),
    `image.${detectedType.extension}`,
  );

  const requestUrl = new URL(uploadEndpoint);
  requestUrl.searchParams.set("key", apiKey);

  let response: Response;
  try {
    response = await fetch(requestUrl, {
      method: "POST",
      body: formData,
    });
  } catch {
    throw new AppError(502, "Image hosting service is unavailable");
  }

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw new AppError(502, "Image hosting service returned an invalid response");
  }

  if (
    !response.ok ||
    !isRecord(payload) ||
    payload.success !== true ||
    !isRecord(payload.data) ||
    typeof payload.data.url !== "string"
  ) {
    throw new AppError(502, "Image hosting service rejected the upload");
  }

  let imageUrl: URL;
  try {
    imageUrl = new URL(payload.data.url);
  } catch {
    throw new AppError(502, "Image hosting service returned an invalid image URL");
  }

  if (imageUrl.protocol !== "https:" || imageUrl.username || imageUrl.password) {
    throw new AppError(502, "Image hosting service returned an invalid image URL");
  }

  return imageUrl.toString();
};
