import assert from "node:assert/strict";
import { once } from "node:events";
import { createServer, type Server } from "node:http";
import test from "node:test";
import express, { type RequestHandler } from "express";
import AppError from "../../errors/AppError.js";
import {
  createAuthMiddleware,
  type BetterAuthInstance,
} from "../../middleware/auth.js";
import globalErrorHandler from "../../middleware/globalErrorHandler.js";
import { imageUpload } from "../../middleware/image-upload.js";
import { createScheduleAdminCollectionRequestController } from "./collection-request.controller.js";
import {
  createAdminCollectionRequestRouter,
  createCollectionRequestRouter,
} from "./collection-request.routes.js";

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

const buildAuth = () => {
  const sessions = new Map<string, unknown>([
    [
      "customer-token",
      {
        user: {
          id: "customer-1",
          role: "customer",
          name: "Nusrat Jahan",
          email: "nusrat@example.com",
          phoneNumber: "01711111111",
        },
      },
    ],
    [
      "customer-no-profile-token",
      { user: { id: "customer-2", role: "customer" } },
    ],
    ["admin-token", { user: { id: "admin-1", role: "admin" } }],
    ["operator-token", { user: { id: "operator-1", role: "operator" } }],
    [
      "banned-customer-token",
      { user: { id: "customer-3", role: "customer", banned: true } },
    ],
  ]);
  const auth: BetterAuthInstance = {
    api: {
      getSession: async ({ headers }) => {
        const token = headers.get("authorization")?.replace(/^Bearer\s+/i, "");
        return (token ? sessions.get(token) ?? null : null) as ReturnType<
          BetterAuthInstance["api"]["getSession"]
        > extends Promise<infer T>
          ? T
          : never;
      },
    },
  };

  return createAuthMiddleware(auth);
};

test("customer collection-request routes enforce Customer auth and expose verified profile fields", async (t) => {
  const guards = buildAuth();
  const calls: string[] = [];
  const previewHandler: RequestHandler = (req, res) => {
    calls.push("preview");
    res.status(200).json({
      success: true,
      message: "preview ok",
      data: { user: req.user, body: req.body },
    });
  };
  const uploadHandler: RequestHandler = (req, res) => {
    calls.push("images");
    res.status(201).json({
      success: true,
      message: "upload ok",
      data: {
        user: req.user,
        mimetype: req.file?.mimetype,
        size: req.file?.size,
      },
    });
  };
  const createHandler: RequestHandler = (req, res) => {
    calls.push("create");
    res.status(201).json({
      success: true,
      message: "create ok",
      data: {
        user: req.user,
        idempotencyKey: req.get("idempotency-key") ?? null,
      },
    });
  };

  const app = express();
  app.use(express.json());
  app.use(
    "/api/v1/collection-requests",
    createCollectionRequestRouter({
      verifyToken: guards.verifyToken,
      verifyCustomer: guards.verifyCustomer,
      imageUpload,
      previewRequest: previewHandler,
      uploadImage: uploadHandler,
      createRequest: createHandler,
    }),
  );
  app.use(globalErrorHandler);

  const server = createServer(app);
  const baseUrl = await startServer(server);
  const base = `${baseUrl}/api/v1/collection-requests`;

  try {
    await t.test("rejects missing tokens on all customer endpoints", async () => {
      const preview = await fetch(`${base}/preview`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      assert.equal(preview.status, 401);
      assert.equal((await preview.json()).code, "AUTH_REQUIRED");

      const create = await fetch(`${base}/`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      assert.equal(create.status, 401);

      const images = await fetch(`${base}/images`, { method: "POST" });
      assert.equal(images.status, 401);
      assert.deepEqual(calls, []);
    });

    await t.test("rejects Admin, Operator, and banned accounts", async () => {
      for (const token of [
        "admin-token",
        "operator-token",
        "banned-customer-token",
      ]) {
        const response = await fetch(`${base}/preview`, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({}),
        });
        assert.equal(response.status, 403, token);
      }
      assert.deepEqual(calls, []);
    });

    await t.test("routes a Customer preview and exposes verified snapshot fields only", async () => {
      const response = await fetch(`${base}/preview`, {
        method: "POST",
        headers: {
          Authorization: "Bearer customer-token",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ marker: "preview" }),
      });
      assert.equal(response.status, 200);
      const payload = (await response.json()) as {
        data: {
          user: Record<string, unknown>;
          body: Record<string, unknown>;
        };
      };
      assert.deepEqual(payload.data.user, {
        id: "customer-1",
        role: "customer",
        name: "Nusrat Jahan",
        email: "nusrat@example.com",
        phoneNumber: "01711111111",
      });
      assert.deepEqual(payload.data.body, { marker: "preview" });

      const noProfile = await fetch(`${base}/preview`, {
        method: "POST",
        headers: {
          Authorization: "Bearer customer-no-profile-token",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({}),
      });
      assert.equal(noProfile.status, 200);
      const noProfilePayload = (await noProfile.json()) as {
        data: { user: Record<string, unknown> };
      };
      assert.deepEqual(noProfilePayload.data.user, {
        id: "customer-2",
        role: "customer",
      });
    });

    await t.test("routes Customer create with Idempotency-Key header available", async () => {
      const response = await fetch(`${base}/`, {
        method: "POST",
        headers: {
          Authorization: "Bearer customer-token",
          "Content-Type": "application/json",
          "Idempotency-Key": "route-key-1",
        },
        body: JSON.stringify({ marker: "create" }),
      });
      assert.equal(response.status, 201);
      const payload = (await response.json()) as {
        data: { idempotencyKey: string };
      };
      assert.equal(payload.data.idempotencyKey, "route-key-1");
    });

    await t.test("routes Customer image uploads through validation middleware", async () => {
      const formData = new FormData();
      formData.append(
        "image",
        new Blob([pngImage], { type: "image/png" }),
        "paper.png",
      );
      const response = await fetch(`${base}/images`, {
        method: "POST",
        headers: { Authorization: "Bearer customer-token" },
        body: formData,
      });
      assert.equal(response.status, 201);
      const payload = (await response.json()) as {
        data: { mimetype: string; size: number };
      };
      assert.equal(payload.data.mimetype, "image/png");
      assert.equal(payload.data.size, pngImage.byteLength);

      const missing = await fetch(`${base}/images`, {
        method: "POST",
        headers: { Authorization: "Bearer customer-token" },
      });
      assert.equal(missing.status, 400);

      const invalidForm = new FormData();
      invalidForm.append(
        "image",
        new Blob([Buffer.from("not an image")], { type: "image/png" }),
        "fake.png",
      );
      const invalid = await fetch(`${base}/images`, {
        method: "POST",
        headers: { Authorization: "Bearer customer-token" },
        body: invalidForm,
      });
      assert.equal(invalid.status, 400);
    });

    await t.test("does not expose extra methods", async () => {
      for (const method of ["GET", "PATCH", "DELETE", "PUT"]) {
        const response = await fetch(`${base}/`, {
          method,
          headers: { Authorization: "Bearer customer-token" },
        });
        assert.equal(response.status, 404, method);
      }
      for (const method of ["GET", "PATCH", "DELETE"]) {
        const response = await fetch(`${base}/preview`, {
          method,
          headers: { Authorization: "Bearer admin-token" },
        });
        assert.equal(response.status, 404, method);
      }
    });
  } finally {
    await closeServer(server);
  }
});

test("admin collection-request routes are read-only and enforce Admin auth", async (t) => {
  const guards = buildAuth();
  const calls: string[] = [];
  const listHandler: RequestHandler = (req, res) => {
    calls.push("list");
    res.status(200).json({
      success: true,
      message: "list ok",
      data: { query: req.query },
    });
  };
  const getHandler: RequestHandler = (req, res) => {
    calls.push("get");
    res.status(200).json({
      success: true,
      message: "get ok",
      data: { requestId: req.params.requestId },
    });
  };
  const mutationHandler =
    (name: string): RequestHandler =>
    (_req, res) => {
      calls.push(name);
      res.status(200).json({ success: true, message: `${name} ok`, data: {} });
    };

  const app = express();
  app.use(express.json());
  app.use(
    "/api/v1/admin/collection-requests",
    createAdminCollectionRequestRouter({
      verifyToken: guards.verifyToken,
      verifyAdmin: guards.verifyAdmin,
      listRequests: listHandler,
      getRequest: getHandler,
      approveRequest: mutationHandler("approve"),
      scheduleRequest: createScheduleAdminCollectionRequestController(
        async (headers, scheduleId) => {
          calls.push("schedule");
          return {
            requestId: scheduleId,
            requestStatus: "SCHEDULED",
            authorization: headers.get("authorization"),
          };
        },
      ),
      reassignRequest: mutationHandler("reassign"),
      rejectRequest: mutationHandler("reject"),
      retryNotifications: mutationHandler("retryNotifications"),
    }),
  );
  app.use(globalErrorHandler);

  const server = createServer(app);
  const baseUrl = await startServer(server);
  const base = `${baseUrl}/api/v1/admin/collection-requests`;
  const requestId = "0000000000000000000000d1";

  try {
    await t.test("rejects missing tokens and non-Admin users", async () => {
      for (const path of ["/", `/${requestId}`]) {
        const missing = await fetch(`${base}${path}`);
        assert.equal(missing.status, 401);

        for (const token of [
          "customer-token",
          "operator-token",
          "banned-customer-token",
        ]) {
          const response = await fetch(`${base}${path}`, {
            headers: { Authorization: `Bearer ${token}` },
          });
          assert.equal(response.status, 403, `${token} ${path}`);
        }
      }
      assert.deepEqual(calls, []);
    });

    await t.test("routes Admin list and detail reads", async () => {
      const list = await fetch(`${base}/?page=2&search=ECO-2026`, {
        headers: { Authorization: "Bearer admin-token" },
      });
      assert.equal(list.status, 200);
      const listPayload = (await list.json()) as {
        data: { query: Record<string, string> };
      };
      assert.equal(listPayload.data.query.page, "2");
      assert.equal(listPayload.data.query.search, "ECO-2026");

      const detail = await fetch(`${base}/${requestId}`, {
        headers: { Authorization: "Bearer admin-token" },
      });
      assert.equal(detail.status, 200);
      const detailPayload = (await detail.json()) as {
        data: { requestId: string };
      };
      assert.equal(detailPayload.data.requestId, requestId);
      assert.deepEqual(calls, ["list", "get"]);
    });

    await t.test("protects management mutations and does not expose deletion", async () => {
      const actions = [
        ["approve", `${requestId}/approve`],
        ["schedule", `${requestId}/schedule`],
        ["reassign", `${requestId}/reassign`],
        ["reject", `${requestId}/reject`],
        ["retryNotifications", `${requestId}/notifications/retry`],
      ] as const;
      for (const [name, path] of actions) {
        const forbidden = await fetch(`${base}/${path}`, {
          method: "POST",
          headers: {
            Authorization: "Bearer customer-token",
            "Content-Type": "application/json",
          },
          body: "{}",
        });
        assert.equal(forbidden.status, 403, name);
        const allowed = await fetch(`${base}/${path}`, {
          method: "POST",
          headers: {
            Authorization: "Bearer admin-token",
            "Content-Type": "application/json",
          },
          body: "{}",
        });
        assert.equal(allowed.status, 200, name);
        if (name === "schedule") {
          const response = (await allowed.json()) as {
            data: {
              requestId: string;
              requestStatus: string;
              authorization: string;
            };
          };
          assert.deepEqual(response.data, {
            requestId,
            requestStatus: "SCHEDULED",
            authorization: "Bearer admin-token",
          });
        }
      }
      const invalidScheduleBody = await fetch(
        `${base}/${requestId}/schedule`,
        {
          method: "POST",
          headers: {
            Authorization: "Bearer admin-token",
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ preferredPickupDate: "2030-01-01" }),
        },
      );
      assert.equal(invalidScheduleBody.status, 400);
      const deletion = await fetch(`${base}/${requestId}`, {
        method: "DELETE",
        headers: { Authorization: "Bearer admin-token" },
      });
      assert.equal(deletion.status, 404);
      assert.deepEqual(calls, [
        "list",
        "get",
        "approve",
        "schedule",
        "reassign",
        "reject",
        "retryNotifications",
      ]);
    });
  } finally {
    await closeServer(server);
  }
});

test("global error handler maps AppError statuses and optional code/details", async () => {
  const app = express();
  app.get("/errors/:status/:code", (req, res, next) => {
    const statusCode = Number(req.params.status);
    next(
      new AppError(statusCode, `error-${statusCode}`, {
        code: req.params.code,
        details: { field: "value" },
      }),
    );
  });
  app.get("/errors/unknown", (_req, _res, next) => {
    next(new Error("unexpected"));
  });
  app.use(globalErrorHandler);

  const originalError = console.error;
  console.error = () => undefined;
  const server = createServer(app);
  const baseUrl = await startServer(server);

  try {
    for (const status of [400, 401, 403, 404, 409, 413, 502, 503]) {
      const response = await fetch(`${baseUrl}/errors/${status}/CODE_${status}`);
      assert.equal(response.status, status);
      assert.deepEqual(await response.json(), {
        success: false,
        message: `error-${status}`,
        code: `CODE_${status}`,
        details: { field: "value" },
      });
    }

    const unknown = await fetch(`${baseUrl}/errors/unknown`);
    assert.equal(unknown.status, 500);
    assert.deepEqual(await unknown.json(), {
      success: false,
      message: "Internal Server Error",
    });
  } finally {
    console.error = originalError;
    await closeServer(server);
  }
});
