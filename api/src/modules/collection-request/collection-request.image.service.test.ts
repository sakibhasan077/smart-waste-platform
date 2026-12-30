import assert from "node:assert/strict";
import test from "node:test";
import { Types } from "mongoose";
import AppError from "../../errors/AppError.js";
import { ERROR_CODES } from "./collection-request.constants.js";
import { createUploadWasteImageService } from "./collection-request.image.service.js";
import {
  createFakeRepository,
  makeCustomer,
  makeImage,
} from "./collection-request.test-helpers.js";
import type {
  WasteImage,
  WasteImageRecord,
} from "./collection-request.interface.js";

const pngBuffer = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADUlEQVR4nGP4z8AAAAMBAQDJ/pLvAAAAAElFTkSuQmCC",
  "base64",
);

const assertAppError = async (
  action: Promise<unknown>,
  statusCode: number,
  code?: string,
): Promise<AppError> => {
  let caught: unknown;
  try {
    await action;
  } catch (error) {
    caught = error;
  }
  assert.ok(caught instanceof AppError, "expected an AppError");
  assert.equal(caught.statusCode, statusCode);
  if (code) {
    assert.equal(caught.code, code);
  }
  return caught;
};

test("image upload stores ownership, validated HTTPS URL, and AVAILABLE status", async () => {
  const savedImages: WasteImage[] = [];
  const service = createUploadWasteImageService({
    uploadImage: async () => "https://i.ibb.co/example/uploaded.png",
    saveImage: async (image) => {
      savedImages.push(image);
      return {
        ...image,
        _id: new Types.ObjectId("0000000000000000000000b1"),
      } as WasteImageRecord;
    },
  });

  const result = await service(
    makeCustomer({ id: "customer-1" }),
    pngBuffer,
    "image/png",
  );
  assert.equal(result.imageId, "0000000000000000000000b1");
  assert.equal(result.url, "https://i.ibb.co/example/uploaded.png");
  assert.equal(result.mimeType, "image/png");
  assert.equal(result.sizeBytes, pngBuffer.byteLength);
  assert.equal(savedImages.length, 1);
  assert.equal(savedImages[0].ownerId, "customer-1");
  assert.equal(savedImages[0].status, "AVAILABLE");
  assert.equal(savedImages[0].requestId, undefined);
});

test("image upload validates customer, buffer, MIME type, and hosted URL", async () => {
  let uploadCalls = 0;
  let saveCalls = 0;
  const service = createUploadWasteImageService({
    uploadImage: async () => {
      uploadCalls += 1;
      return "https://i.ibb.co/example/uploaded.png";
    },
    saveImage: async (image) => {
      saveCalls += 1;
      return {
        ...image,
        _id: new Types.ObjectId(),
      } as WasteImageRecord;
    },
  });

  await assertAppError(
    service(makeCustomer({ id: "  " }), pngBuffer, "image/png"),
    401,
    ERROR_CODES.AUTH_REQUIRED,
  );
  await assertAppError(
    service(makeCustomer(), Buffer.alloc(0), "image/png"),
    400,
    ERROR_CODES.VALIDATION_ERROR,
  );
  await assertAppError(
    service(makeCustomer(), pngBuffer, "image/gif"),
    400,
    ERROR_CODES.VALIDATION_ERROR,
  );
  assert.equal(uploadCalls, 0);
  assert.equal(saveCalls, 0);
});

test("image upload maps upload failures and rejects non-HTTPS or credentialed URLs", async () => {
  const baseService = (url: string, failure?: unknown) =>
    createUploadWasteImageService({
      uploadImage: async () => {
        if (failure !== undefined) {
          throw failure;
        }
        return url;
      },
      saveImage: async (image) =>
        ({ ...image, _id: new Types.ObjectId() }) as WasteImageRecord,
    });

  await assertAppError(
    baseService("", new AppError(503, "Image hosting is not configured")).call(
      null,
      makeCustomer(),
      pngBuffer,
      "image/png",
    ),
    503,
  );
  await assertAppError(
    baseService("", new Error("network down")).call(
      null,
      makeCustomer(),
      pngBuffer,
      "image/png",
    ),
    502,
    "IMAGE_HOST_UNAVAILABLE",
  );
  for (const url of [
    "http://i.ibb.co/example/image.png",
    "https://user:pass@i.ibb.co/example/image.png",
    "not-a-url",
  ]) {
    await assertAppError(
      baseService(url)(makeCustomer(), pngBuffer, "image/png"),
      502,
      "IMAGE_HOST_INVALID_RESPONSE",
    );
  }
});

test("image upload maps storage failures to 500", async () => {
  const service = createUploadWasteImageService({
    uploadImage: async () => "https://i.ibb.co/example/uploaded.png",
    saveImage: async () => {
      throw new Error("write failed");
    },
  });
  await assertAppError(
    service(makeCustomer(), pngBuffer, "image/png"),
    500,
    ERROR_CODES.INTERNAL_ERROR,
  );
});

test("image claiming is atomic per owner and attempt, and release is attempt-scoped", async () => {
  const fake = createFakeRepository();
  const image = makeImage({ ownerId: "customer-1", status: "AVAILABLE" });
  fake.state.images.set(String(image._id), image);
  const otherImage = makeImage({
    _id: makeImage()._id,
    ownerId: "customer-1",
    url: "https://i.ibb.co/example/other.png",
    status: "AVAILABLE",
  });
  fake.state.images.set(String(otherImage._id), otherImage);

  const attemptA = new Types.ObjectId();
  const attemptB = new Types.ObjectId();

  const claimed = await fake.repo.claimImage({
    imageId: String(image._id),
    ownerId: "customer-1",
    requestId: attemptA,
  });
  assert.equal(claimed?.status, "CLAIMED");
  assert.equal(claimed?.requestId?.toString(), attemptA.toString());

  // Re-claiming by another attempt or owner fails.
  assert.equal(
    await fake.repo.claimImage({
      imageId: String(image._id),
      ownerId: "customer-1",
      requestId: attemptB,
    }),
    null,
  );
  assert.equal(
    await fake.repo.claimImage({
      imageId: String(otherImage._id),
      ownerId: "other-customer",
      requestId: attemptA,
    }),
    null,
  );
  assert.equal(otherImage.status, "AVAILABLE");

  // Claim the second image under attempt B.
  const claimedB = await fake.repo.claimImage({
    imageId: String(otherImage._id),
    ownerId: "customer-1",
    requestId: attemptB,
  });
  assert.equal(claimedB?.status, "CLAIMED");

  const released = await fake.repo.releaseImagesByAttempt({
    ownerId: "customer-1",
    requestId: attemptA,
  });
  assert.equal(released, 1);
  assert.equal(image.status, "AVAILABLE");
  assert.equal(image.requestId, undefined);
  assert.equal(otherImage.status, "CLAIMED");
  assert.equal(otherImage.requestId?.toString(), attemptB.toString());
});
