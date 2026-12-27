import assert from "node:assert/strict";
import { once } from "node:events";
import { createServer, type Server } from "node:http";
import test from "node:test";
import express from "express";
import globalErrorHandler from "./globalErrorHandler.js";
import { imageUpload, optionalImageUpload } from "./image-upload.js";

const pngImage = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADUlEQVR4nGP4z8AAAAMBAQDJ/pLvAAAAAElFTkSuQmCC",
  "base64",
);
const jpegSignature = Buffer.from([
  0xff, 0xd8, 0xff, 0xdb, 0x00, 0x43, ...Array(67).fill(0),
]);
const webpSignature = Buffer.concat([
  Buffer.from("RIFF"),
  Buffer.from([0, 0, 0, 0]),
  Buffer.from("WEBPVP8 "),
  Buffer.from([0, 0, 0, 0]),
]);

const startServer = async (server: Server): Promise<string> => {
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();

  if (!address || typeof address === "string") {
    throw new Error("Test server did not bind to a TCP address");
  }

  return `http://127.0.0.1:${address.port}`;
};

const closeServer = async (server: Server): Promise<void> => {
  await new Promise<void>((resolve, reject) => {
    server.close((error) => {
      if (error) {
        reject(error);
      } else {
        resolve();
      }
    });
  });
};

test("image upload middleware validates file signatures and enforces limits", async (t) => {
  const app = express();
  app.post("/upload", imageUpload, (req, res) => {
    res.json({
      mimetype: req.file?.mimetype,
      size: req.file?.size,
    });
  });
  app.use(globalErrorHandler);

  const server = createServer(app);
  const baseUrl = await startServer(server);

  try {
    await t.test("accepts supported content despite untrusted client metadata", async () => {
      const formData = new FormData();
      formData.append(
        "image",
        new Blob([pngImage], { type: "text/plain" }),
        "spoofed.txt",
      );
      const response = await fetch(`${baseUrl}/upload`, {
        method: "POST",
        body: formData,
      });

      assert.equal(response.status, 200);
      assert.deepEqual(await response.json(), {
        mimetype: "image/png",
        size: pngImage.byteLength,
      });
    });

    await t.test("accepts JPEG, PNG, and WebP signatures", async () => {
      const cases = [
        { buffer: jpegSignature, mime: "image/jpeg" },
        { buffer: pngImage, mime: "image/png" },
        { buffer: webpSignature, mime: "image/webp" },
      ];

      for (const item of cases) {
        const formData = new FormData();
        formData.append(
          "image",
          new Blob([item.buffer], { type: "application/octet-stream" }),
          "upload.bin",
        );
        const response = await fetch(`${baseUrl}/upload`, {
          method: "POST",
          body: formData,
        });

        assert.equal(response.status, 200);
        assert.deepEqual(await response.json(), {
          mimetype: item.mime,
          size: item.buffer.byteLength,
        });
      }
    });

    await t.test("rejects content with an unsupported or absent signature", async () => {
      const formData = new FormData();
      formData.append(
        "image",
        new Blob([Buffer.from("not an image")], { type: "image/png" }),
        "fake.png",
      );
      const unsupported = await fetch(`${baseUrl}/upload`, {
        method: "POST",
        body: formData,
      });
      assert.equal(unsupported.status, 400);

      const missing = await fetch(`${baseUrl}/upload`, { method: "POST" });
      assert.equal(missing.status, 400);
    });

    await t.test("rejects uploads larger than 5 MB", async () => {
      const formData = new FormData();
      formData.append(
        "image",
        new Blob([new Uint8Array(5 * 1024 * 1024 + 1)], {
          type: "image/png",
        }),
        "large.png",
      );
      const response = await fetch(`${baseUrl}/upload`, {
        method: "POST",
        body: formData,
      });

      assert.equal(response.status, 413);
    });
  } finally {
    await closeServer(server);
  }
});

test("optional image upload middleware allows requests without a file and validates files when present", async (t) => {
  const app = express();
  app.use(express.json());
  app.patch("/upload", optionalImageUpload, (req, res) => {
    res.json({ hasFile: Boolean(req.file), name: req.body.name });
  });
  app.use(globalErrorHandler);

  const server = createServer(app);
  const baseUrl = await startServer(server);
  try {
    await t.test("continues when no image is provided", async () => {
      const response = await fetch(`${baseUrl}/upload`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: "Paper" }),
      });
      assert.equal(response.status, 200);
      assert.deepEqual(await response.json(), { hasFile: false, name: "Paper" });
    });

    await t.test("accepts a supported multipart image", async () => {
      const formData = new FormData();
      formData.append("name", "Paper");
      formData.append("image", new Blob([pngImage]), "paper.png");
      const response = await fetch(`${baseUrl}/upload`, {
        method: "PATCH",
        body: formData,
      });
      assert.equal(response.status, 200);
      assert.deepEqual(await response.json(), { hasFile: true, name: "Paper" });
    });

    await t.test("rejects unsupported multipart image content", async () => {
      const formData = new FormData();
      formData.append("image", new Blob([Buffer.from("not an image")]), "fake.png");
      const response = await fetch(`${baseUrl}/upload`, {
        method: "PATCH",
        body: formData,
      });
      assert.equal(response.status, 400);
    });
  } finally {
    await closeServer(server);
  }
});
