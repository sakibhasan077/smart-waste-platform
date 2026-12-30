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
import {
  createPublicServiceAreaRouter,
  createServiceAreaRouter,
} from "./service-area.routes.js";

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

test("service area admin routes enforce authentication and Admin role on every endpoint", async (t) => {
  const sessions = new Map([
    ["admin-token", { user: { id: "admin-id", role: "admin" } }],
    ["customer-token", { user: { id: "customer-id", role: "customer" } }],
    ["operator-token", { user: { id: "operator-id", role: "operator" } }],
    [
      "banned-admin-token",
      { user: { id: "admin-id", role: "admin", banned: true } },
    ],
    ["legacy-token", { user: { id: "legacy-id" } }],
  ]);
  const auth: BetterAuthInstance = {
    api: {
      getSession: async ({ headers }) => {
        const token = headers
          .get("authorization")
          ?.replace(/^Bearer\s+/i, "");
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
        data: {
          name,
          ...(name === "update" ? { areaId: req.params.areaId } : {}),
        },
      });
    };

  const app = express();
  app.use(express.json());
  app.use(
    "/api/v1/admin/service-areas",
    createServiceAreaRouter({
      verifyToken: guards.verifyToken,
      verifyAdmin: guards.verifyAdmin,
      createServiceArea: handler("create"),
      listServiceAreas: handler("list"),
      updateServiceArea: handler("update"),
    }),
  );
  app.use(globalErrorHandler);

  const server = createServer(app);
  const baseUrl = await startServer(server);
  const base = `${baseUrl}/api/v1/admin/service-areas`;
  const areaId = "507f1f77bcf86cd799439011";

  const endpoints: Array<{
    name: string;
    method: string;
    path: string;
    status: number;
    body?: Record<string, unknown>;
  }> = [
    {
      name: "create",
      method: "POST",
      path: "/",
      status: 201,
      body: {
        name: "Dhanmondi",
        cityOrDistrict: "Dhaka",
        description: "Residential area",
      },
    },
    { name: "list", method: "GET", path: "/", status: 200 },
    {
      name: "update",
      method: "PATCH",
      path: `/${areaId}`,
      status: 200,
      body: { isActive: false },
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

    await t.test(
      "rejects non-Admin, banned, and role-less accounts on all endpoints",
      async () => {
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
            assert.equal(
              response.status,
              403,
              `${token} ${endpoint.name}`,
            );
          }
        }
        assert.deepEqual(calls, []);
      },
    );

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

        assert.equal(response.status, endpoint.status, endpoint.name);
        const payload = (await response.json()) as {
          success: boolean;
          data: { name: string; areaId?: string };
        };
        assert.equal(payload.success, true);
        assert.equal(payload.data.name, endpoint.name);
        if (endpoint.name === "update") {
          assert.equal(payload.data.areaId, areaId);
        }
      }

      assert.deepEqual(
        calls,
        endpoints.map(
          (endpoint) => `${endpoint.name}:Bearer admin-token`,
        ),
      );
    });

    await t.test("does not expose DELETE routes", async () => {
      for (const path of ["/", `/${areaId}`]) {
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

test("public service area route is unauthenticated and returns active areas only", async (t) => {
  const activeAreas = [
    {
      _id: "active-id",
      name: "Dhanmondi",
      cityOrDistrict: "Dhaka",
      description: "Residential area",
    },
  ];
  const app = express();
  app.use(
    "/api/v1/service-areas",
    createPublicServiceAreaRouter({
      getActiveServiceAreas: (_req, res) => {
        res.status(200).json({
          success: true,
          message: "Active service areas retrieved successfully",
          data: activeAreas,
        });
      },
    }),
  );
  app.use(globalErrorHandler);

  const server = createServer(app);
  const baseUrl = await startServer(server);
  try {
    await t.test(
      "allows an unauthenticated request and returns active areas",
      async () => {
        const response = await fetch(`${baseUrl}/api/v1/service-areas`);

        assert.equal(response.status, 200);
        assert.deepEqual(await response.json(), {
          success: true,
          message: "Active service areas retrieved successfully",
          data: activeAreas,
        });
      },
    );

    await t.test(
      "returns an empty data array when no active areas exist",
      async () => {
        const emptyApp = express();
        emptyApp.use(
          "/api/v1/service-areas",
          createPublicServiceAreaRouter({
            getActiveServiceAreas: (_req, res) => {
              res.status(200).json({
                success: true,
                message: "Active service areas retrieved successfully",
                data: [],
              });
            },
          }),
        );
        emptyApp.use(globalErrorHandler);

        const emptyServer = createServer(emptyApp);
        const emptyBaseUrl = await startServer(emptyServer);
        try {
          const response = await fetch(
            `${emptyBaseUrl}/api/v1/service-areas`,
          );
          assert.equal(response.status, 200);
          assert.deepEqual(await response.json(), {
            success: true,
            message: "Active service areas retrieved successfully",
            data: [],
          });
        } finally {
          await closeServer(emptyServer);
        }
      },
    );
  } finally {
    await closeServer(server);
  }
});
