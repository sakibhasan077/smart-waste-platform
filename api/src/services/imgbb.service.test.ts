import assert from "node:assert/strict";
import test from "node:test";
import env from "../config/env.js";
import AppError from "../errors/AppError.js";
import { uploadImageToImgBB } from "./imgbb.service.js";

const pngImage = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADUlEQVR4nGP4z8AAAAMBAQDJ/pLvAAAAAElFTkSuQmCC",
  "base64",
);

const withUploadConfig = async (
  apiKey: string | undefined,
  run: () => Promise<void>,
): Promise<void> => {
  const previousKey = env.IMGBB_API_KEY;
  const previousFetch = globalThis.fetch;
  env.IMGBB_API_KEY = apiKey;

  try {
    await run();
  } finally {
    env.IMGBB_API_KEY = previousKey;
    globalThis.fetch = previousFetch;
  }
};

test("ImgBB uploader posts a validated binary image and returns only its direct URL", async () => {
  await withUploadConfig("test-key", async () => {
    let capturedRequest: Request | undefined;
    globalThis.fetch = async (input, init) => {
      capturedRequest = new Request(input, init);
      return Response.json({
        success: true,
        data: {
          url: "https://i.ibb.co/example/category.png",
          delete_url: "https://api.imgbb.com/delete/example",
        },
      });
    };

    const imageUrl = await uploadImageToImgBB(pngImage);
    assert.equal(imageUrl, "https://i.ibb.co/example/category.png");
    assert.ok(capturedRequest);
    assert.equal(capturedRequest.method, "POST");
    assert.equal(new URL(capturedRequest.url).pathname, "/1/upload");
    assert.equal(new URL(capturedRequest.url).searchParams.get("key"), "test-key");

    const formData = await capturedRequest.formData();
    const uploadedImage = formData.get("image");
    assert.ok(uploadedImage instanceof File);
    assert.equal(uploadedImage.type, "image/png");
    assert.equal(uploadedImage.name, "image.png");
    assert.equal(await uploadedImage.arrayBuffer().then((data) => data.byteLength), pngImage.byteLength);
  });
});

test("ImgBB uploader reports missing configuration without making a request", async () => {
  await withUploadConfig(undefined, async () => {
    globalThis.fetch = async () => {
      throw new Error("fetch should not be called");
    };

    await assert.rejects(uploadImageToImgBB(pngImage), (error: unknown) => {
      assert.ok(error instanceof AppError);
      assert.equal(error.statusCode, 503);
      return true;
    });
  });
});

test("ImgBB uploader maps network and provider failures to safe errors", async (t) => {
  await withUploadConfig("test-key", async () => {
    await t.test("does not propagate network error details", async () => {
      globalThis.fetch = async () => {
        throw new Error("provider details must not escape");
      };

      await assert.rejects(uploadImageToImgBB(pngImage), (error: unknown) => {
        assert.ok(error instanceof AppError);
        assert.equal(error.statusCode, 502);
        assert.equal(error.message, "Image hosting service is unavailable");
        return true;
      });
    });

    await t.test("does not expose failed provider response details", async () => {
      globalThis.fetch = async () =>
        Response.json(
          {
            success: false,
            error: { message: "provider details must not escape" },
          },
          { status: 400 },
        );

      await assert.rejects(uploadImageToImgBB(pngImage), (error: unknown) => {
        assert.ok(error instanceof AppError);
        assert.equal(error.statusCode, 502);
        assert.equal(error.message, "Image hosting service rejected the upload");
        return true;
      });
    });
  });
});
