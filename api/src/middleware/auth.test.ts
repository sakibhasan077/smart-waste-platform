import assert from "node:assert/strict";
import { once } from "node:events";
import { createServer, type Server } from "node:http";
import test from "node:test";
import express from "express";
import type { BetterAuthInstance } from "./auth.js";
import { createAuthMiddleware } from "./auth.js";
import AppError from "../errors/AppError.js";

interface Session {
  user: {
    id: string;
    role?: unknown;
    banned?: boolean;
  };
}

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

test("Better Auth middleware enforces bearer sessions and role guards", async (t) => {
  const sessions = new Map<string, Session>([
    ["customer-token", { user: { id: "customer-id", role: "customer", banned: false } }],
    ["operator-token", { user: { id: "operator-id", role: "operator", banned: false } }],
    ["admin-token", { user: { id: "admin-id", role: "admin", banned: false } }],
    ["banned-operator-token", { user: { id: "banned-operator-id", role: "operator", banned: true } }],
    ["banned-admin-token", { user: { id: "banned-admin-id", role: "admin", banned: true } }],
    ["invalid-role-token", { user: { id: "user-id", role: "unexpected" } }],
  ]);
  let verificationCalls = 0;
  const auth: BetterAuthInstance = {
    api: {
      getSession: async ({ headers }) => {
        verificationCalls += 1;
        const authorization = headers.get("authorization");
        const token = authorization?.match(/^Bearer\s+(\S+)$/i)?.[1];
        return token ? sessions.get(token) ?? null : null;
      },
    },
  };
  const middleware = createAuthMiddleware(auth);
  const app = express();

  app.get(
    "/customer",
    middleware.verifyToken,
    middleware.verifyCustomer,
    (req, res) => res.json({ user: req.user }),
  );
  app.get(
    "/operator",
    middleware.verifyToken,
    middleware.verifyOperator,
    (req, res) => res.json({ user: req.user }),
  );
  app.get(
    "/admin",
    middleware.verifyToken,
    middleware.verifyAdmin,
    (req, res) => res.json({ user: req.user }),
  );
  app.use(
    (
      error: unknown,
      _req: express.Request,
      res: express.Response,
      _next: express.NextFunction,
    ) => {
      if (error instanceof AppError) {
        res.status(error.statusCode).json({ message: error.message });
        return;
      }
      res.status(500).json({ message: "Internal Server Error" });
    },
  );

  const server = createServer(app);
  const baseUrl = await startServer(server);

  try {
    await t.test("accepts each canonical role on its own route", async () => {
      const cases = [
        { path: "/customer", token: "customer-token", id: "customer-id" },
        { path: "/operator", token: "operator-token", id: "operator-id" },
        { path: "/admin", token: "admin-token", id: "admin-id" },
      ];

      for (const item of cases) {
        const response = await fetch(`${baseUrl}${item.path}`, {
          headers: { Authorization: `Bearer ${item.token}` },
        });
        assert.equal(response.status, 200);
        assert.deepEqual(await response.json(), {
          user: { id: item.id, role: item.path.slice(1) },
        });
      }
    });

    await t.test("rejects a missing Bearer token without cookie fallback", async () => {
      const callsBefore = verificationCalls;
      const response = await fetch(`${baseUrl}/admin`, {
        headers: { Cookie: "better-auth.session_token=admin-token" },
      });

      assert.equal(response.status, 401);
      assert.equal(verificationCalls, callsBefore);

      const basicAuth = await fetch(`${baseUrl}/admin`, {
        headers: { Authorization: "Basic admin-token" },
      });
      assert.equal(basicAuth.status, 401);
      assert.equal(verificationCalls, callsBefore);
    });

    await t.test("rejects invalid and revoked sessions", async () => {
      const invalid = await fetch(`${baseUrl}/admin`, {
        headers: { Authorization: "Bearer invalid-token" },
      });
      assert.equal(invalid.status, 401);

      const expired = await fetch(`${baseUrl}/admin`, {
        headers: { Authorization: "Bearer expired-token" },
      });
      assert.equal(expired.status, 401);

      sessions.delete("admin-token");
      const revoked = await fetch(`${baseUrl}/admin`, {
        headers: { Authorization: "Bearer admin-token" },
      });
      assert.equal(revoked.status, 401);
    });

    await t.test("rejects banned accounts even with a valid session", async () => {
      const bannedOperator = await fetch(`${baseUrl}/operator`, {
        headers: { Authorization: "Bearer banned-operator-token" },
      });
      assert.equal(bannedOperator.status, 403);
      assert.deepEqual(await bannedOperator.json(), {
        message: "Account is deactivated",
      });

      const bannedAdmin = await fetch(`${baseUrl}/admin`, {
        headers: { Authorization: "Bearer banned-admin-token" },
      });
      assert.equal(bannedAdmin.status, 403);
      assert.deepEqual(await bannedAdmin.json(), {
        message: "Account is deactivated",
      });
    });

    await t.test("rejects unknown roles and cross-role access", async () => {
      const invalidRole = await fetch(`${baseUrl}/admin`, {
        headers: { Authorization: "Bearer invalid-role-token" },
      });
      assert.equal(invalidRole.status, 403);

      const customer = await fetch(`${baseUrl}/admin`, {
        headers: { Authorization: "Bearer customer-token" },
      });
      assert.equal(customer.status, 403);

      const operator = await fetch(`${baseUrl}/admin`, {
        headers: { Authorization: "Bearer operator-token" },
      });
      assert.equal(operator.status, 403);

      const clientClaim = await fetch(`${baseUrl}/admin?role=admin&userId=admin-id`, {
        headers: { Authorization: "Bearer customer-token" },
      });
      assert.equal(clientClaim.status, 403);
    });
  } finally {
    await closeServer(server);
  }
});
