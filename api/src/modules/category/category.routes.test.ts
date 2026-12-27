import assert from "node:assert/strict";
import { once } from "node:events";
import { createServer, type Server } from "node:http";
import test from "node:test";
import express, { type RequestHandler } from "express";
import { createAuthMiddleware, type BetterAuthInstance } from "../../middleware/auth.js";
import globalErrorHandler from "../../middleware/globalErrorHandler.js";
import { imageUpload, optionalImageUpload } from "../../middleware/image-upload.js";
import {
  createCategoryRouter,
  createPublicCategoryRouter,
} from "./category.routes.js";

const pngImage = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADUlEQVR4nGP4z8AAAAMBAQDJ/pLvAAAAAElFTkSuQmCC",
  "base64",
);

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

test("category creation route enforces auth before image upload and controller", async (t) => {
  const sessions = new Map([
    ["admin-token", { user: { id: "admin-id", role: "admin" } }],
    ["customer-token", { user: { id: "customer-id", role: "customer" } }],
    ["operator-token", { user: { id: "operator-id", role: "operator" } }],
  ]);
  const auth: BetterAuthInstance = {
    api: {
      getSession: async ({ headers }) => {
        const token = headers.get("authorization")?.replace(/^Bearer\s+/i, "");
        return token ? sessions.get(token) ?? null : null;
      },
    },
  };
  const guards = createAuthMiddleware(auth);
  let controllerCalls = 0;
  let deleteCalls = 0;
  const controller: RequestHandler = (_req, res) => {
    controllerCalls += 1;
    res.status(201).json({ success: true });
  };
  const updateController: RequestHandler = (_req, res) => {
    controllerCalls += 1;
    res.status(200).json({ success: true });
  };
  const deleteController: RequestHandler = (_req, res) => {
    deleteCalls += 1;
    res.status(200).json({
      success: true,
      message:
        "Category deactivated; permanent deletion is unavailable until collection usage can be verified.",
      data: { isActive: false },
    });
  };
  const categories = [
    { _id: "active-id", name: "Paper", isActive: true },
    { _id: "inactive-id", name: "Glass", isActive: false },
  ];
  const getAllCategories: RequestHandler = (_req, res) => {
    res.status(200).json({
      success: true,
      message: "Categories retrieved successfully",
      data: categories,
    });
  };
  const app = express();
  app.use(
    "/api/v1/admin/categories",
    createCategoryRouter({
      verifyToken: guards.verifyToken,
      verifyAdmin: guards.verifyAdmin,
      imageUpload,
      optionalImageUpload,
      createCategory: controller,
      updateCategory: updateController,
      deleteCategory: deleteController,
      getAllCategories,
    }),
  );
  app.use(globalErrorHandler);

  const server = createServer(app);
  const baseUrl = await startServer(server);
  try {
    await t.test("rejects a missing token", async () => {
      const response = await fetch(`${baseUrl}/api/v1/admin/categories`, {
        method: "POST",
      });

      assert.equal(response.status, 401);
      assert.equal(controllerCalls, 0);

      const getResponse = await fetch(`${baseUrl}/api/v1/admin/categories`);
      assert.equal(getResponse.status, 401);
    });

    await t.test("rejects Customer and Operator users before upload parsing", async () => {
      for (const token of ["customer-token", "operator-token"]) {
        const response = await fetch(`${baseUrl}/api/v1/admin/categories`, {
          method: "POST",
          headers: { Authorization: `Bearer ${token}` },
        });

        assert.equal(response.status, 403);

        const getResponse = await fetch(
          `${baseUrl}/api/v1/admin/categories`,
          { headers: { Authorization: `Bearer ${token}` } },
        );
        assert.equal(getResponse.status, 403);
      }
      assert.equal(controllerCalls, 0);
    });

    await t.test("rejects a missing image for an authenticated Admin", async () => {
      const response = await fetch(`${baseUrl}/api/v1/admin/categories`, {
        method: "POST",
        headers: { Authorization: "Bearer admin-token" },
      });

      assert.equal(response.status, 400);
      assert.equal(controllerCalls, 0);
    });

    await t.test("allows an Admin request with an uploaded image", async () => {
      const formData = new FormData();
      formData.append(
        "image",
        new Blob([pngImage], { type: "image/png" }),
        "category.png",
      );
      const response = await fetch(`${baseUrl}/api/v1/admin/categories`, {
        method: "POST",
        headers: { Authorization: "Bearer admin-token" },
        body: formData,
      });

      assert.equal(response.status, 201);
      assert.equal(controllerCalls, 1);
    });

    await t.test("rejects PATCH requests without an Admin token", async () => {
      const response = await fetch(`${baseUrl}/api/v1/admin/categories/507f1f77bcf86cd799439011`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: false }),
      });

      assert.equal(response.status, 401);
      assert.equal(controllerCalls, 1);
    });

    await t.test("rejects Customer and Operator PATCH requests before the controller", async () => {
      for (const token of ["customer-token", "operator-token"]) {
        const response = await fetch(
          `${baseUrl}/api/v1/admin/categories/507f1f77bcf86cd799439011`,
          {
            method: "PATCH",
            headers: {
              Authorization: `Bearer ${token}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({ isActive: false }),
          },
        );
        assert.equal(response.status, 403);
      }
      assert.equal(controllerCalls, 1);
    });

    await t.test("allows an Admin PATCH without an image file", async () => {
      const response = await fetch(`${baseUrl}/api/v1/admin/categories/507f1f77bcf86cd799439011`, {
        method: "PATCH",
        headers: {
          Authorization: "Bearer admin-token",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ isActive: false }),
      });

      assert.equal(response.status, 200);
      assert.equal(controllerCalls, 2);
    });

    await t.test("returns all categories, including inactive categories, to Admin", async () => {
      const response = await fetch(`${baseUrl}/api/v1/admin/categories`, {
        headers: { Authorization: "Bearer admin-token" },
      });

      assert.equal(response.status, 200);
      assert.deepEqual(await response.json(), {
        success: true,
        message: "Categories retrieved successfully",
        data: categories,
      });
    });

    await t.test("DELETE rejects a missing token and non-admin users", async () => {
      const url = `${baseUrl}/api/v1/admin/categories/507f1f77bcf86cd799439011`;
      const missingToken = await fetch(url, { method: "DELETE" });
      assert.equal(missingToken.status, 401);

      for (const token of ["customer-token", "operator-token"]) {
        const response = await fetch(url, {
          method: "DELETE",
          headers: { Authorization: `Bearer ${token}` },
        });
        assert.equal(response.status, 403);
      }
      assert.equal(deleteCalls, 0);
    });

    await t.test("Admin DELETE reaches the deactivation controller", async () => {
      const response = await fetch(
        `${baseUrl}/api/v1/admin/categories/507f1f77bcf86cd799439011`,
        {
          method: "DELETE",
          headers: { Authorization: "Bearer admin-token" },
        },
      );
      assert.equal(response.status, 200);
      assert.equal(deleteCalls, 1);
      assert.deepEqual(await response.json(), {
        success: true,
        message:
          "Category deactivated; permanent deletion is unavailable until collection usage can be verified.",
        data: { isActive: false },
      });
    });
  } finally {
    await closeServer(server);
  }
});

test("public category list is unauthenticated and returns active results only", async (t) => {
  const activeCategories = [
    {
      _id: "active-id",
      name: "Paper",
      description: "Paper waste",
      image: "https://i.ibb.co/paper.png",
      pricePerKg: 1,
    },
  ];
  const app = express();
  app.use(
    "/api/v1/categories",
    createPublicCategoryRouter({
      getActiveCategories: (_req, res) => {
        res.status(200).json({
          success: true,
          message: "Active categories retrieved successfully",
          data: activeCategories,
        });
      },
    }),
  );
  app.use(globalErrorHandler);

  const server = createServer(app);
  const baseUrl = await startServer(server);
  try {
    await t.test("allows an unauthenticated request and returns active categories", async () => {
      const response = await fetch(`${baseUrl}/api/v1/categories`);

      assert.equal(response.status, 200);
      assert.deepEqual(await response.json(), {
        success: true,
        message: "Active categories retrieved successfully",
        data: activeCategories,
      });
    });

    await t.test("returns an empty data array when no active categories exist", async () => {
      const emptyApp = express();
      emptyApp.use(
        "/api/v1/categories",
        createPublicCategoryRouter({
          getActiveCategories: (_req, res) => {
            res.status(200).json({
              success: true,
              message: "Active categories retrieved successfully",
              data: [],
            });
          },
        }),
      );
      emptyApp.use(globalErrorHandler);

      const emptyServer = createServer(emptyApp);
      const emptyBaseUrl = await startServer(emptyServer);
      try {
        const response = await fetch(`${emptyBaseUrl}/api/v1/categories`);
        assert.equal(response.status, 200);
        assert.deepEqual(await response.json(), {
          success: true,
          message: "Active categories retrieved successfully",
          data: [],
        });
      } finally {
        await closeServer(emptyServer);
      }
    });
  } finally {
    await closeServer(server);
  }
});
