import { fileTypeFromBuffer } from "file-type";

const supportedImageExtensions = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
} as const;

export type SupportedImageMimeType = keyof typeof supportedImageExtensions;

export interface SupportedImageType {
  mime: SupportedImageMimeType;
  extension: (typeof supportedImageExtensions)[SupportedImageMimeType];
}

const isSupportedImageMimeType = (
  mime: string,
): mime is SupportedImageMimeType =>
  mime === "image/jpeg" || mime === "image/png" || mime === "image/webp";

export const detectSupportedImageType = async (
  buffer: Uint8Array,
): Promise<SupportedImageType | undefined> => {
  const detectedType = await fileTypeFromBuffer(buffer);

  if (!detectedType || !isSupportedImageMimeType(detectedType.mime)) {
    return undefined;
  }

  return {
    mime: detectedType.mime,
    extension: supportedImageExtensions[detectedType.mime],
  };
};
