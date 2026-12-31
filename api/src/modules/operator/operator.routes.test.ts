import assert from "node:assert/strict";
import { once } from "node:events";
import { createServer, type Server } from "node:http";
import test from "node:test";
import express, { type RequestHandler } from "express";
import {
  createAuthMiddleware,
  type BetterAuthInstance,
} from "../../middleware/auth.js";
import globalErrorHandler from "../../middleware/globalErrorHandler.js";
import { createOperatorRouter } from "./operator.routes.js";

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

test("operator routes enforce authentication and Admin role on every endpoint", async (t) => {
  const sessions = new Map([
    ["admin-token", { user: { id: "admin-id", role: "admin", banned: false } }],
    [
      "customer-token",
      { user: { id: "customer-id", role: "customer", banned: false } },
    ],
    [
      "operator-token",
      { user: { id: "operator-id", role: "operator", banned: false } },
    ],
    ["banned-admin-token", { user: { id: "admin-id", role: "admin", banned: true } }],
    ["legacy-token", { user: { id: "legacy-id", banned: false } }],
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
  const calls: string[] = [];

  const handler =
    (name: string): RequestHandler =>
    (req, res) => {
      calls.push(`${name}:${req.get("authorization") ?? ""}`);
      res.status(name === "create" ? 201 : 200).json({
        success: true,
        message: `${name} ok`,
        data: { name },
      });
    };

  const app = express();
  app.use(express.json());
  app.use(
    "/api/v1/admin/operators",
    createOperatorRouter({
      verifyToken: guards.verifyToken,
      verifyAdmin: guards.verifyAdmin,
      createOperator: handler("create"),
      convertCustomer: handler("convert"),
      listOperators: handler("list"),
      getOperator: handler("get"),
      updateOperator: handler("update"),
      deactivateOperator: handler("deactivate"),
    }),
  );
  app.use(globalErrorHandler);

  const server = createServer(app);
  const baseUrl = await startServer(server);
  const base = `${baseUrl}/api/v1/admin/operators`;

  const endpoints: Array<{
    name: string;
    method: string;
    path: string;
    body?: Record<string, unknown>;
  }> = [
    { name: "create", method: "POST", path: "/", body: {} },
    { name: "convert", method: "POST", path: "/convert", body: {} },
    { name: "list", method: "GET", path: "/" },
    { name: "get", method: "GET", path: "/operator-1" },
    { name: "update", method: "PATCH", path: "/operator-1", body: {} },
    {
      name: "deactivate",
      method: "PATCH",
      path: "/operator-1/deactivate",
      body: {},
    },
  ];

  try {
    await t.test("rejects missing tokens on all endpoints", async () => {
      for (const endpoint of endpoints) {
        const response = await fetch(`${base}${endpoint.path}`, {
          method: endpoint.method,
          headers:
            endpoint.body === undefined
              ? undefined
              : { "content-type": "application/json" },
          body:
            endpoint.body === undefined
              ? undefined
              : JSON.stringify(endpoint.body),
        });
        assert.equal(response.status, 401, endpoint.name);
      }
      assert.deepEqual(calls, []);
    });

    await t.test("rejects non-Admin and invalid accounts on all endpoints", async () => {
      for (const token of [
        "customer-token",
        "operator-token",
        "banned-admin-token",
        "legacy-token",
      ]) {
        for (const endpoint of endpoints) {
          const response = await fetch(`${base}${endpoint.path}`, {
            method: endpoint.method,
            headers: {
              Authorization: `Bearer ${token}`,
              ...(endpoint.body === undefined
                ? {}
                : { "content-type": "application/json" }),
            },
            body:
              endpoint.body === undefined
                ? undefined
                : JSON.stringify(endpoint.body),
          });
          assert.equal(response.status, 403, `${token} ${endpoint.name}`);
        }
      }
      assert.deepEqual(calls, []);
    });

    await t.test("routes Admin requests to the correct handlers", async () => {
      for (const endpoint of endpoints) {
        const response = await fetch(`${base}${endpoint.path}`, {
          method: endpoint.method,
          headers: {
            Authorization: "Bearer admin-token",
            ...(endpoint.body === undefined
              ? {}
              : { "content-type": "application/json" }),
          },
          body:
            endpoint.body === undefined
              ? undefined
              : JSON.stringify(endpoint.body),
        });

        assert.equal(
          response.status,
          endpoint.name === "create" ? 201 : 200,
          endpoint.name,
        );
        const payload = (await response.json()) as {
          success: boolean;
          data: { name: string };
        };
        assert.equal(payload.success, true);
        assert.equal(payload.data.name, endpoint.name);
      }

      assert.deepEqual(
        calls,
        endpoints.map(
          (endpoint) => `${endpoint.name}:Bearer admin-token`,
        ),
      );
    });

      await t.test("does not expose DELETE lifecycle routes", async () => {
        for (const path of ["/", "/operator-1", "/operator-1/deactivate"]) {
        const response = await fetch(`${base}${path}`, {
          method: "DELETE",
          headers: { Authorization: "Bearer admin-token" },
        });
        assert.equal(response.status, 404);
      }
      assert.equal(
        calls.some((call) => call.startsWith("delete:")),
        false,
      );
    });
  } finally {
    await closeServer(server);
  }
});
