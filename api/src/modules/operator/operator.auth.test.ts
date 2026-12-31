import assert from "node:assert/strict";
import test from "node:test";
import { createOperatorAuthGateway } from "./operator.auth.js";
import type {
  OperatorBetterAuthApi,
  OperatorProfileUpdate,
} from "./operator.interface.js";

interface RecordedCall {
  method: string;
  options: unknown;
}

const createFakeApi = (
  overrides: Partial<Record<keyof OperatorBetterAuthApi, unknown>> = {},
) => {
  const calls: RecordedCall[] = [];
  const api: OperatorBetterAuthApi = {
    getSession: async (options) => {
      calls.push({ method: "getSession", options });
      return { user: { id: "admin-id", role: "admin", banned: false } };
    },
    createUser: async (options) => {
      calls.push({ method: "createUser", options });
      return {
        user: {
          id: "operator-1",
          name: options.body.name,
          email: options.body.email,
          phoneNumber: options.body.data.phoneNumber,
          role: "operator",
          banned: false,
          createdAt: "2026-01-01T00:00:00.000Z",
          updatedAt: "2026-01-01T00:00:00.000Z",
        },
      };
    },
    getUser: async (options) => {
      calls.push({ method: "getUser", options });
      return {
        id: options.query.id,
        name: "Operator",
        email: "operator@example.com",
        phoneNumber: "01712345678",
        role: "operator",
        banned: false,
        createdAt: "2026-01-01T00:00:00.000Z",
        updatedAt: "2026-01-01T00:00:00.000Z",
      };
    },
    listUsers: async (options) => {
      calls.push({ method: "listUsers", options });
      return {
        users: [
          {
            id: "operator-1",
            name: "Operator",
            email: "operator@example.com",
            phoneNumber: "01712345678",
            role: "operator",
            banned: false,
            createdAt: "2026-01-01T00:00:00.000Z",
            updatedAt: "2026-01-01T00:00:00.000Z",
          },
        ],
        total: 1,
        limit: options.query.limit,
        offset: options.query.offset,
      };
    },
    adminUpdateUser: async (options) => {
      calls.push({ method: "adminUpdateUser", options });
      return {
        id: options.body.userId,
        name: "Updated",
        email: "operator@example.com",
        phoneNumber: "01712345678",
        role: "operator",
        banned: false,
        createdAt: "2026-01-01T00:00:00.000Z",
        updatedAt: "2026-01-01T00:00:00.000Z",
      };
    },
    setRole: async (options) => {
      calls.push({ method: "setRole", options });
      return {
        user: {
          id: options.body.userId,
          name: "Operator",
          email: "operator@example.com",
          phoneNumber: "01712345678",
          role: options.body.role,
          banned: false,
          createdAt: "2026-01-01T00:00:00.000Z",
          updatedAt: "2026-01-01T00:00:00.000Z",
        },
      };
    },
    setUserPassword: async (options) => {
      calls.push({ method: "setUserPassword", options });
      return { status: true };
    },
    revokeUserSessions: async (options) => {
      calls.push({ method: "revokeUserSessions", options });
      return { success: true };
    },
    banUser: async (options) => {
      calls.push({ method: "banUser", options });
      return {
        user: {
          id: options.body.userId,
          name: "Operator",
          email: "operator@example.com",
          role: "operator",
          banned: true,
        },
      };
    },
    unbanUser: async (options) => {
      calls.push({ method: "unbanUser", options });
      return {
        user: {
          id: options.body.userId,
          name: "Operator",
          email: "operator@example.com",
          role: "operator",
          banned: false,
        },
      };
    },
  };

  for (const [method, implementation] of Object.entries(overrides)) {
    (api as unknown as Record<string, unknown>)[method] = implementation;
  }

  return { api, calls };
};

test("operator auth gateway forwards headers and enforces Operator creation defaults", async () => {
  const { api, calls } = createFakeApi();
  const gateway = createOperatorAuthGateway(api);
  const headers = new Headers({ authorization: "Bearer admin-token" });

  const created = await gateway.createUser(headers, {
    name: "Operator",
    email: "operator@example.com",
    phoneNumber: "01712345678",
    password: "strongpass",
  });

  assert.equal(created.role, "operator");
  const call = calls[0];
  assert.equal(call?.method, "createUser");
  assert.deepEqual(call?.options, {
    headers,
    body: {
      name: "Operator",
      email: "operator@example.com",
      password: "strongpass",
      role: "operator",
      data: { phoneNumber: "01712345678", banned: false },
    },
  });
});

test("operator auth gateway returns null for a missing user and rethrows other errors", async () => {
  const headers = new Headers({ authorization: "Bearer admin-token" });

  const notFound = createFakeApi({
    getUser: async () => {
      throw {
        statusCode: 404,
        body: { code: "USER_NOT_FOUND", message: "User not found" },
      };
    },
  });
  const missing = await createOperatorAuthGateway(notFound.api).getUser(
    headers,
    "missing",
  );
  assert.equal(missing, null);

  const forbidden = createFakeApi({
    getUser: async () => {
      throw {
        statusCode: 403,
        body: { code: "FORBIDDEN", message: "Forbidden" },
      };
    },
  });
  await assert.rejects(
    createOperatorAuthGateway(forbidden.api).getUser(headers, "operator-1"),
  );
});

test("operator auth gateway treats Better Auth listUsers error shape as a failure", async () => {
  const headers = new Headers({ authorization: "Bearer admin-token" });
  const failing = createFakeApi({
    listUsers: async () => ({ users: [], total: 0 }),
  });

  await assert.rejects(
    createOperatorAuthGateway(failing.api).listUsers(headers, {
      limit: 100,
      offset: 0,
    }),
    /Better Auth list users failed/,
  );
});

test("operator auth gateway requests explicit Operator filter, newest first", async () => {
  const headers = new Headers({ authorization: "Bearer admin-token" });
  const { api, calls } = createFakeApi();
  const gateway = createOperatorAuthGateway(api);

  const result = await gateway.listUsers(headers, { limit: 100, offset: 0 });

  assert.equal(result.total, 1);
  assert.equal(result.users[0]?.id, "operator-1");
  assert.deepEqual(calls[0]?.options, {
    headers,
    query: {
      limit: 100,
      offset: 0,
      sortBy: "createdAt",
      sortDirection: "desc",
      filterField: "role",
      filterValue: "operator",
      filterOperator: "eq",
    },
  });
});

test("operator auth gateway forwards profile updates and rejects unsuccessful status responses", async () => {
  const headers = new Headers({ authorization: "Bearer admin-token" });
  const { api, calls } = createFakeApi();
  const gateway = createOperatorAuthGateway(api);
  const data: OperatorProfileUpdate = {
    name: "Updated Name",
    phoneNumber: "01712345678",
  };

  const updated = await gateway.updateProfile(headers, "operator-1", data);
  assert.equal(updated.name, "Updated");
  assert.deepEqual(calls[0]?.options, {
    headers,
    body: { userId: "operator-1", data },
  });

  const failedPassword = createFakeApi({
    setUserPassword: async () => ({ status: false }),
  });
  await assert.rejects(
    createOperatorAuthGateway(failedPassword.api).setPassword(
      headers,
      "operator-1",
      "newpassword",
    ),
    /Better Auth password update failed/,
  );

  const failedRevoke = createFakeApi({
    revokeUserSessions: async () => ({ success: false }),
  });
  await assert.rejects(
    createOperatorAuthGateway(failedRevoke.api).revokeSessions(
      headers,
      "operator-1",
    ),
    /Better Auth session revocation failed/,
  );
});

test("operator auth gateway verifies Better Auth ban and unban results", async () => {
  const headers = new Headers({ authorization: "Bearer admin-token" });
  const { api, calls } = createFakeApi();
  const gateway = createOperatorAuthGateway(api);

  const banned = await gateway.setBanned(
    headers,
    "operator-1",
    true,
    "Operator deactivated",
  );
  assert.equal(banned.banned, true);
  assert.deepEqual(calls[0]?.options, {
    headers,
    body: {
      userId: "operator-1",
      banReason: "Operator deactivated",
    },
  });

  const failed = createFakeApi({
    banUser: async () => ({
      user: {
        id: "operator-1",
        name: "Operator",
        email: "operator@example.com",
        role: "operator",
        banned: false,
      },
    }),
  });
  await assert.rejects(
    createOperatorAuthGateway(failed.api).setBanned(
      headers,
      "operator-1",
      true,
    ),
    /not confirmed/,
  );
});
