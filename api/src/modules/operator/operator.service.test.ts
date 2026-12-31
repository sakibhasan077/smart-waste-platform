import assert from "node:assert/strict";
import test from "node:test";
import AppError from "../../errors/AppError.js";
import { createOperatorService } from "./operator.service.js";
import { DEACTIVATION_UNASSIGN_STATUSES } from "../collection-request/collection-request.constants.js";
import type {
  OperatorAuthGateway,
  OperatorProfileUpdate,
  OperatorSessionUser,
  OperatorUserRecord,
  SafeOperator,
} from "./operator.interface.js";

type GatewayMethod = keyof OperatorAuthGateway;

interface FakeGatewayOptions {
  users?: OperatorUserRecord[];
  sessions?: Record<string, OperatorSessionUser>;
  fail?: Partial<Record<GatewayMethod, unknown>>;
  failQueue?: Partial<Record<GatewayMethod, Array<unknown | undefined>>>;
}

interface GatewayCall {
  method: GatewayMethod;
  headers: Headers;
  args: unknown[];
}

const adminHeaders = () =>
  new Headers({ authorization: "Bearer admin-token" });

const createFakeGateway = (options: FakeGatewayOptions = {}) => {
  const users = new Map<string, OperatorUserRecord>(
    (options.users ?? []).map((user) => [user.id, user]),
  );
  const sessions = new Map<string, OperatorSessionUser>(
    Object.entries(
      options.sessions ?? {
        "admin-token": { id: "admin-id", role: "admin", banned: false },
      },
    ),
  );
  const calls: GatewayCall[] = [];
  const failQueue: Partial<Record<GatewayMethod, Array<unknown | undefined>>> =
    {};

  for (const [method, queue] of Object.entries(options.failQueue ?? {})) {
    failQueue[method as GatewayMethod] = [...(queue ?? [])];
  }

  const checkFailure = (method: GatewayMethod): void => {
    const queue = failQueue[method];
    if (queue && queue.length > 0) {
      const failure = queue.shift();
      if (failure !== undefined) {
        throw failure;
      }
      return;
    }
    if (options.fail && Object.hasOwn(options.fail, method)) {
      throw options.fail[method];
    }
  };

  const record = <T>(
    method: GatewayMethod,
    headers: Headers,
    args: unknown[],
    handler: () => T | Promise<T>,
  ): Promise<T> => {
    calls.push({ method, headers, args });
    try {
      checkFailure(method);
    } catch (error) {
      return Promise.reject(error);
    }
    return Promise.resolve().then(handler);
  };

  const nextTimestamp = () => new Date(Date.now() + users.size * 1000).toISOString();

  const gateway: OperatorAuthGateway = {
    getSession: (headers) =>
      record("getSession", headers, [], () => {
        const token = headers
          .get("authorization")
          ?.replace(/^Bearer\s+/i, "")
          .trim();
        return token ? sessions.get(token) ?? null : null;
      }),

    createUser: (headers, input) =>
      record("createUser", headers, [input], () => {
        const existing = [...users.values()].find(
          (user) => user.email.toLowerCase() === input.email.toLowerCase(),
        );
        if (existing) {
          throw {
            statusCode: 400,
            body: {
              code: "USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL",
              message: "User already exists. Use another email.",
            },
          };
        }
        const timestamp = nextTimestamp();
        const user: OperatorUserRecord = {
          id: `created-${users.size + 1}`,
          name: input.name,
          email: input.email,
          phoneNumber: input.phoneNumber,
          role: "operator",
          banned: false,
          createdAt: timestamp,
          updatedAt: timestamp,
        };
        users.set(user.id, user);
        return user;
      }),

    getUser: (headers, userId) =>
      record("getUser", headers, [userId], () => users.get(userId) ?? null),

    listUsers: (headers, query) =>
      record("listUsers", headers, [query], () => {
        const operators = [...users.values()].filter(
          (user) => user.role === "operator",
        );
        return {
          users: operators.slice(query.offset, query.offset + query.limit),
          total: operators.length,
        };
      }),

    updateProfile: (headers, userId, data) =>
      record("updateProfile", headers, [userId, data], () => {
        const user = users.get(userId);
        if (!user) {
          throw {
            statusCode: 404,
            body: { code: "USER_NOT_FOUND", message: "User not found" },
          };
        }
        const updated: OperatorUserRecord = {
          ...user,
          ...(data.name !== undefined ? { name: data.name } : {}),
          ...(data.phoneNumber !== undefined
            ? { phoneNumber: data.phoneNumber }
            : {}),
          updatedAt: nextTimestamp(),
        };
        users.set(userId, updated);
        return updated;
      }),

    setRole: (headers, userId, role) =>
      record("setRole", headers, [userId, role], () => {
        const user = users.get(userId);
        if (!user) {
          throw {
            statusCode: 404,
            body: { code: "USER_NOT_FOUND", message: "User not found" },
          };
        }
        const updated: OperatorUserRecord = { ...user, role };
        users.set(userId, updated);
        return updated;
      }),

    setPassword: (headers, userId, newPassword) =>
      record("setPassword", headers, [userId, newPassword], () => undefined),

    revokeSessions: (headers, userId) =>
      record("revokeSessions", headers, [userId], () => {
        for (const [token, session] of sessions) {
          if (session.id === userId) {
            sessions.delete(token);
          }
        }
      }),

    setBanned: (headers, userId, banned) =>
      record("setBanned", headers, [userId, banned], () => {
        const user = users.get(userId);
        if (!user) {
          throw {
            statusCode: 404,
            body: { code: "USER_NOT_FOUND", message: "User not found" },
          };
        }
        const updated = { ...user, banned };
        users.set(userId, updated);
        return updated;
      }),
  };

  return { gateway, users, sessions, calls };
};

const makeUser = (
  overrides: Partial<OperatorUserRecord> = {},
): OperatorUserRecord => ({
  id: "operator-1",
  name: "Operator One",
  email: "operator1@example.com",
  phoneNumber: "01712345678",
  role: "operator",
  banned: false,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
  ...overrides,
});

const assertAppError = async (
  action: Promise<unknown>,
  statusCode: number,
  message?: string | RegExp,
): Promise<AppError> => {
  let caught: unknown;
  try {
    await action;
  } catch (error) {
    caught = error;
  }
  assert.ok(caught instanceof AppError, "expected an AppError");
  assert.equal(caught.statusCode, statusCode);
  if (typeof message === "string") {
    assert.equal(caught.message, message);
  } else if (message instanceof RegExp) {
    assert.match(caught.message, message);
  }
  return caught;
};

const assertSafeOperator = (operator: SafeOperator) => {
  assert.deepEqual(Object.keys(operator).sort(), [
    "createdAt",
    "email",
    "id",
    "isActive",
    "name",
    "phoneNumber",
    "role",
    "status",
    "updatedAt",
  ]);
  assert.equal(operator.role, "operator");
};

const assertEveryCallUsesAdminHeaders = (calls: GatewayCall[]) => {
  for (const call of calls) {
    assert.equal(
      call.headers.get("authorization"),
      "Bearer admin-token",
      `expected ${call.method} to receive the original Authorization header`,
    );
  }
};

test("operator service re-verifies Admin authorization before privileged calls", async (t) => {
  const cases: Array<{
    name: string;
    sessions?: Record<string, OperatorSessionUser>;
    fail?: unknown;
    statusCode: number;
  }> = [
    { name: "missing session", sessions: {}, statusCode: 401 },
    {
      name: "non-Admin role",
      sessions: {
        "admin-token": { id: "customer-id", role: "customer", banned: false },
      },
      statusCode: 403,
    },
    {
      name: "missing role",
      sessions: { "admin-token": { id: "legacy-id", banned: false } },
      statusCode: 403,
    },
    {
      name: "banned Admin",
      sessions: {
        "admin-token": { id: "admin-id", role: "admin", banned: true },
      },
      statusCode: 403,
    },
    {
      name: "legacy Admin missing banned field",
      sessions: {
        "admin-token": { id: "admin-id", role: "admin" },
      },
      statusCode: 403,
    },
    {
      name: "session lookup failure",
      fail: new Error("auth unavailable"),
      statusCode: 503,
    },
  ];

  for (const scenario of cases) {
    await t.test(scenario.name, async () => {
      const { gateway, calls } = createFakeGateway({
        sessions: scenario.sessions,
        ...(scenario.fail !== undefined
          ? { fail: { getSession: scenario.fail } }
          : {}),
      });
      const service = createOperatorService({
        auth: gateway,
        getLifecycleStatuses: async () => new Map(),
      });
      const headers = adminHeaders();

      await assertAppError(
        service.listOperators(headers, {}),
        scenario.statusCode,
      );
      assert.deepEqual(
        calls.map((call) => call.method),
        ["getSession"],
      );
    });
  }
});

test("createOperator normalizes input, forwards headers, and returns safe fields", async () => {
  const { gateway, calls, users } = createFakeGateway();
  const service = createOperatorService({
    auth: gateway,
    getLifecycleStatuses: async () => new Map(),
  });
  const headers = adminHeaders();

  const created = await service.createOperator(headers, {
    name: "  New Operator  ",
    email: "  NEW.OPERATOR@Example.com ",
    phoneNumber: " 01712345678 ",
    password: "strongpass",
  });

  assertSafeOperator(created);
  assert.equal(created.name, "New Operator");
  assert.equal(created.email, "new.operator@example.com");
  assert.equal(created.phoneNumber, "01712345678");
  assert.equal(created.status, "active");
  assert.equal(created.isActive, true);
  assert.equal("password" in created, false);
  assert.equal("banReason" in created, false);

  assert.deepEqual(
    calls.map((call) => call.method),
    ["getSession", "createUser"],
  );
  assert.deepEqual(calls[1]?.args[0], {
    name: "New Operator",
    email: "new.operator@example.com",
    phoneNumber: "01712345678",
    password: "strongpass",
  });
  assertEveryCallUsesAdminHeaders(calls);
  assert.equal(users.size, 1);
});

test("createOperator rejects unsupported fields and invalid input before creating", async (t) => {
  const invalidPayloads: Array<{ name: string; payload: unknown }> = [
    { name: "non-object payload", payload: null },
    { name: "array payload", payload: [] },
    {
      name: "role field",
      payload: {
        name: "Operator",
        email: "operator@example.com",
        phoneNumber: "01712345678",
        password: "strongpass",
        role: "admin",
      },
    },
    {
      name: "banned field",
      payload: {
        name: "Operator",
        email: "operator@example.com",
        phoneNumber: "01712345678",
        password: "strongpass",
        banned: true,
      },
    },
    {
      name: "Better Auth data field",
      payload: {
        name: "Operator",
        email: "operator@example.com",
        phoneNumber: "01712345678",
        password: "strongpass",
        data: { role: "admin" },
      },
    },
    {
      name: "missing name",
      payload: {
        name: "   ",
        email: "operator@example.com",
        phoneNumber: "01712345678",
        password: "strongpass",
      },
    },
    {
      name: "invalid email",
      payload: {
        name: "Operator",
        email: "not-an-email",
        phoneNumber: "01712345678",
        password: "strongpass",
      },
    },
    {
      name: "invalid phone",
      payload: {
        name: "Operator",
        email: "operator@example.com",
        phoneNumber: "12345",
        password: "strongpass",
      },
    },
    {
      name: "short password",
      payload: {
        name: "Operator",
        email: "operator@example.com",
        phoneNumber: "01712345678",
        password: "short",
      },
    },
    {
      name: "long password",
      payload: {
        name: "Operator",
        email: "operator@example.com",
        phoneNumber: "01712345678",
        password: "a".repeat(129),
      },
    },
  ];

  for (const { name, payload } of invalidPayloads) {
    await t.test(name, async () => {
      const { gateway, calls } = createFakeGateway();
      const service = createOperatorService({
        auth: gateway,
        getLifecycleStatuses: async () => new Map(),
      });

      await assertAppError(
        service.createOperator(adminHeaders(), payload),
        400,
      );
      assert.deepEqual(
        calls.map((call) => call.method),
        ["getSession"],
      );
    });
  }
});

test("createOperator maps duplicate email conflicts to 409", async (t) => {
  for (const failure of [
    {
      name: "USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL",
      error: {
        statusCode: 400,
        body: {
          code: "USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL",
          message: "User already exists.",
        },
      },
    },
    {
      name: "USER_ALREADY_EXISTS",
      error: {
        statusCode: 400,
        body: { code: "USER_ALREADY_EXISTS", message: "User already exists." },
      },
    },
    {
      name: "MongoDB duplicate key",
      error: { code: 11000 },
    },
  ]) {
    await t.test(failure.name, async () => {
      const { gateway } = createFakeGateway({
        fail: { createUser: failure.error },
      });
      const service = createOperatorService({
        auth: gateway,
        getLifecycleStatuses: async () => new Map(),
      });

      await assertAppError(
        service.createOperator(adminHeaders(), {
          name: "Operator",
          email: "operator@example.com",
          phoneNumber: "01712345678",
          password: "strongpass",
        }),
        409,
        /already exists/,
      );
    });
  }

  await t.test("existing account in fake store", async () => {
    const { gateway, calls } = createFakeGateway({
      users: [makeUser({ id: "existing", email: "operator@example.com" })],
    });
    const service = createOperatorService({ auth: gateway });

    await assertAppError(
      service.createOperator(adminHeaders(), {
        name: "Operator",
        email: "OPERATOR@example.com",
        phoneNumber: "01712345678",
        password: "strongpass",
      }),
      409,
    );
    assert.equal(
      calls.some((call) => call.method === "createUser"),
      true,
    );
  });
});

test("convertCustomer converts a Customer in place and revokes sessions last", async () => {
  const customer = makeUser({
    id: "customer-1",
    name: "Old Name",
    email: "customer@example.com",
    phoneNumber: "01700000000",
    role: "customer",
    banned: false,
  });
  const { gateway, calls, users } = createFakeGateway({
    users: [customer],
  });
  const service = createOperatorService({ auth: gateway });
  const headers = adminHeaders();

  const converted = await service.convertCustomer(headers, {
    userId: "customer-1",
    name: "  Operator Name ",
    phoneNumber: " 01712345678 ",
    password: "newpassword",
  });

  assertSafeOperator(converted);
  assert.equal(converted.id, "customer-1");
  assert.equal(converted.email, "customer@example.com");
  assert.equal(converted.name, "Operator Name");
  assert.equal(converted.phoneNumber, "01712345678");
  assert.equal(converted.role, "operator");
  assert.equal(converted.status, "active");
  assert.equal(users.get("customer-1")?.role, "operator");
  assert.equal(users.size, 1);

  assert.deepEqual(
    calls.map((call) => call.method),
    [
      "getSession",
      "getUser",
      "updateProfile",
      "setPassword",
      "setRole",
      "revokeSessions",
      "getUser",
    ],
  );
  assert.deepEqual(calls[2]?.args, [
    "customer-1",
    { name: "Operator Name", phoneNumber: "01712345678" },
  ]);
  assert.deepEqual(calls[3]?.args, ["customer-1", "newpassword"]);
  assert.deepEqual(calls[4]?.args, ["customer-1", "operator"]);
  assert.deepEqual(calls[5]?.args, ["customer-1"]);
  assertEveryCallUsesAdminHeaders(calls);
});

test("listOperators does not report pending or inactive lifecycle records as active", async () => {
  const users = [
    makeUser({ id: "active", banned: false }),
    makeUser({ id: "banned", banned: true }),
    makeUser({ id: "pending", banned: false }),
    makeUser({ id: "inactive", banned: false }),
  ];
  const { gateway } = createFakeGateway({ users });
  const service = createOperatorService({
    auth: gateway,
    getLifecycleStatuses: async () =>
      new Map([
        ["pending", "DEACTIVATING"],
        ["inactive", "DEACTIVATED"],
      ]),
  });

  const result = await service.listOperators(adminHeaders(), {});

  assert.deepEqual(
    result.operators
      .map(({ id, status, isActive }) => ({ id, status, isActive }))
      .sort((left, right) => left.id.localeCompare(right.id)),
    [
      { id: "active", status: "active", isActive: true },
      { id: "banned", status: "banned", isActive: false },
      { id: "inactive", status: "inactive", isActive: false },
      { id: "pending", status: "deactivating", isActive: false },
    ],
  );
  assert.deepEqual(
    (await service.listOperators(adminHeaders(), { status: "deactivating" }))
      .operators.map((operator) => operator.id),
    ["pending"],
  );
  assert.deepEqual(
    (await service.listOperators(adminHeaders(), { status: "inactive" }))
      .operators.map((operator) => operator.id),
    ["inactive"],
  );
});

test("convertCustomer preserves banned Customer status and does not touch ban fields", async () => {
  const bannedCustomer = makeUser({
    id: "banned-customer",
    role: "customer",
    banned: true,
  });
  const { gateway, calls } = createFakeGateway({
    users: [bannedCustomer],
  });
  const service = createOperatorService({ auth: gateway });

  const converted = await service.convertCustomer(adminHeaders(), {
    userId: "banned-customer",
    name: "Banned Operator",
    phoneNumber: "01712345678",
    password: "newpassword",
  });

  assert.equal(converted.status, "banned");
  assert.equal(converted.isActive, false);
  assert.equal(converted.role, "operator");
  const profileCall = calls.find((call) => call.method === "updateProfile");
  assert.deepEqual(profileCall?.args, [
    "banned-customer",
    { name: "Banned Operator", phoneNumber: "01712345678" },
  ]);
  assert.equal(
    calls.some((call) => call.method === "setRole" && call.args[1] !== "operator"),
    false,
  );
});

test("convertCustomer rejects non-Customer targets and unsupported fields", async (t) => {
  await t.test("existing Operator returns conflict", async () => {
    const { gateway, calls } = createFakeGateway({
      users: [makeUser({ id: "existing-operator" })],
    });
    const service = createOperatorService({ auth: gateway });

    await assertAppError(
      service.convertCustomer(adminHeaders(), {
        userId: "existing-operator",
        name: "Operator",
        phoneNumber: "01712345678",
        password: "newpassword",
      }),
      409,
      "User is already an Operator",
    );
    assert.equal(
      calls.some((call) =>
        ["updateProfile", "setPassword", "setRole", "revokeSessions"].includes(
          call.method,
        ),
      ),
      false,
    );
  });

  await t.test("Admin returns conflict", async () => {
    const { gateway } = createFakeGateway({
      users: [makeUser({ id: "admin-user", role: "admin" })],
    });
    const service = createOperatorService({ auth: gateway });

    await assertAppError(
      service.convertCustomer(adminHeaders(), {
        userId: "admin-user",
        name: "Operator",
        phoneNumber: "01712345678",
        password: "newpassword",
      }),
      409,
      "Admin accounts cannot be converted to an Operator",
    );
  });

  await t.test("missing role returns conflict", async () => {
    const legacy = makeUser({ id: "legacy-user", role: undefined });
    const { gateway } = createFakeGateway({ users: [legacy] });
    const service = createOperatorService({ auth: gateway });

    await assertAppError(
      service.convertCustomer(adminHeaders(), {
        userId: "legacy-user",
        name: "Operator",
        phoneNumber: "01712345678",
        password: "newpassword",
      }),
      409,
    );
  });

  await t.test("missing target returns 404", async () => {
    const { gateway } = createFakeGateway();
    const service = createOperatorService({ auth: gateway });

    await assertAppError(
      service.convertCustomer(adminHeaders(), {
        userId: "missing",
        name: "Operator",
        phoneNumber: "01712345678",
        password: "newpassword",
      }),
      404,
      "Customer not found",
    );
  });

  await t.test("email and role fields are rejected", async () => {
    const { gateway, calls } = createFakeGateway({
      users: [makeUser({ id: "customer-1", role: "customer" })],
    });
    const service = createOperatorService({ auth: gateway });

    await assertAppError(
      service.convertCustomer(adminHeaders(), {
        userId: "customer-1",
        name: "Operator",
        phoneNumber: "01712345678",
        password: "newpassword",
        email: "changed@example.com",
      }),
      400,
      /Unsupported conversion field: email/,
    );
    assert.equal(
      calls.some((call) => call.method === "getUser"),
      false,
    );
  });
});

test("convertCustomer reports failures and rolls back earlier steps", async (t) => {
  const baseCustomer = () =>
    makeUser({
      id: "customer-1",
      name: "Original Name",
      phoneNumber: "01700000000",
      role: "customer",
    });

  const payload = {
    userId: "customer-1",
    name: "Operator Name",
    phoneNumber: "01712345678",
    password: "newpassword",
  };

  await t.test("profile update failure", async () => {
    const { gateway, calls } = createFakeGateway({
      users: [baseCustomer()],
      fail: { updateProfile: new Error("profile failed") },
    });
    const service = createOperatorService({ auth: gateway });

    await assertAppError(
      service.convertCustomer(adminHeaders(), payload),
      500,
      "Conversion did not complete: failed to update the Customer profile",
    );
    assert.deepEqual(
      calls.map((call) => call.method),
      ["getSession", "getUser", "updateProfile"],
    );
  });

  await t.test("password failure restores profile", async () => {
    const { gateway, calls, users } = createFakeGateway({
      users: [baseCustomer()],
      fail: { setPassword: new Error("password failed") },
    });
    const service = createOperatorService({ auth: gateway });

    await assertAppError(
      service.convertCustomer(adminHeaders(), payload),
      500,
      "Conversion did not complete: failed to set the Operator password",
    );
    assert.deepEqual(
      calls.map((call) => call.method),
      ["getSession", "getUser", "updateProfile", "setPassword", "updateProfile"],
    );
    assert.deepEqual(calls[4]?.args, [
      "customer-1",
      { name: "Original Name", phoneNumber: "01700000000" },
    ]);
    assert.equal(users.get("customer-1")?.role, "customer");
    assert.equal(users.get("customer-1")?.name, "Original Name");
  });

  await t.test("role failure restores profile", async () => {
    const { gateway, calls, users } = createFakeGateway({
      users: [baseCustomer()],
      fail: { setRole: new Error("role failed") },
    });
    const service = createOperatorService({ auth: gateway });

    await assertAppError(
      service.convertCustomer(adminHeaders(), payload),
      500,
      "Conversion did not complete: failed to change the account role",
    );
    assert.deepEqual(
      calls.map((call) => call.method),
      [
        "getSession",
        "getUser",
        "updateProfile",
        "setPassword",
        "setRole",
        "updateProfile",
      ],
    );
    assert.equal(users.get("customer-1")?.role, "customer");
    assert.equal(users.get("customer-1")?.name, "Original Name");
  });

  await t.test("session revocation failure restores role and profile", async () => {
    const { gateway, calls, users } = createFakeGateway({
      users: [baseCustomer()],
      fail: { revokeSessions: new Error("revoke failed") },
    });
    const service = createOperatorService({ auth: gateway });

    await assertAppError(
      service.convertCustomer(adminHeaders(), payload),
      500,
      "Conversion did not complete: existing sessions could not be revoked",
    );
    assert.deepEqual(
      calls.map((call) => call.method),
      [
        "getSession",
        "getUser",
        "updateProfile",
        "setPassword",
        "setRole",
        "revokeSessions",
        "setRole",
        "updateProfile",
      ],
    );
    assert.deepEqual(calls[6]?.args, ["customer-1", "customer"]);
    assert.deepEqual(calls[7]?.args, [
      "customer-1",
      { name: "Original Name", phoneNumber: "01700000000" },
    ]);
    assert.equal(users.get("customer-1")?.role, "customer");
    assert.equal(users.get("customer-1")?.name, "Original Name");
  });

  await t.test("failed rollback requires reconciliation and never reports success", async () => {
    const { gateway, calls, users } = createFakeGateway({
      users: [baseCustomer()],
      failQueue: {
        revokeSessions: [new Error("revoke failed")],
        setRole: [undefined, new Error("rollback role failed")],
      },
    });
    const service = createOperatorService({ auth: gateway });

    await assertAppError(
      service.convertCustomer(adminHeaders(), payload),
      500,
      "Conversion did not complete and requires manual reconciliation.",
    );
    assert.deepEqual(
      calls.map((call) => call.method),
      [
        "getSession",
        "getUser",
        "updateProfile",
        "setPassword",
        "setRole",
        "revokeSessions",
        "setRole",
        "updateProfile",
      ],
    );
    assert.equal(users.get("customer-1")?.role, "operator");
  });
});

test("listOperators filters Operators locally and returns pagination metadata", async () => {
  const users = [
    makeUser({
      id: "op-old",
      name: "Old Operator",
      email: "old@example.com",
      phoneNumber: "01700000001",
      banned: false,
      createdAt: "2026-01-01T00:00:00.000Z",
    }),
    makeUser({
      id: "op-new",
      name: "New Operator",
      email: "new@example.com",
      phoneNumber: "01700000002",
      banned: false,
      createdAt: "2026-01-03T00:00:00.000Z",
    }),
    makeUser({
      id: "op-banned",
      name: "Banned Operator",
      email: "banned@example.com",
      phoneNumber: "01700000003",
      banned: true,
      createdAt: "2026-01-02T00:00:00.000Z",
    }),
    makeUser({
      id: "op-legacy-missing-banned",
      name: "Legacy Operator",
      email: "legacy@example.com",
      phoneNumber: null,
      banned: undefined,
      createdAt: "2026-01-04T00:00:00.000Z",
    }),
    makeUser({
      id: "customer",
      name: "Customer",
      email: "customer@example.com",
      role: "customer",
    }),
    makeUser({
      id: "missing-role",
      name: "Missing Role",
      email: "missing@example.com",
      role: undefined,
    }),
    makeUser({
      id: "invalid-role",
      name: "Invalid Role",
      email: "invalid@example.com",
      role: "superadmin",
    }),
  ];
  const { gateway, calls } = createFakeGateway({ users });
  const service = createOperatorService({
    auth: gateway,
    getLifecycleStatuses: async () => new Map(),
  });

  const result = await service.listOperators(adminHeaders(), {});

  assert.deepEqual(
    result.operators.map((operator) => operator.id),
    [
      "op-legacy-missing-banned",
      "op-new",
      "op-banned",
      "op-old",
    ],
  );
  assert.equal(result.operators[0]?.status, "banned");
  assert.equal(result.operators[0]?.isActive, false);
  assert.deepEqual(result.pagination, {
    page: 1,
    limit: 10,
    total: 4,
    totalPages: 1,
  });
  assert.equal(
    result.operators.every((operator) => operator.role === "operator"),
    true,
  );
  assertEveryCallUsesAdminHeaders(calls);
});

test("listOperators supports search, status, and pagination validation", async (t) => {
  const users = [
    makeUser({
      id: "op-1",
      name: "Alice Rahman",
      email: "alice@example.com",
      phoneNumber: "01711111111",
      banned: false,
      createdAt: "2026-01-01T00:00:00.000Z",
    }),
    makeUser({
      id: "op-2",
      name: "Bob Hasan",
      email: "bob@example.com",
      phoneNumber: "01822222222",
      banned: true,
      createdAt: "2026-01-02T00:00:00.000Z",
    }),
    makeUser({
      id: "op-3",
      name: "Carol Akter",
      email: "carol@example.com",
      phoneNumber: "01933333333",
      banned: false,
      createdAt: "2026-01-03T00:00:00.000Z",
    }),
  ];

  const run = async (query: unknown) => {
    const { gateway, calls } = createFakeGateway({ users });
    const service = createOperatorService({
      auth: gateway,
      getLifecycleStatuses: async () => new Map(),
    });
    const result = await service.listOperators(adminHeaders(), query);
    assertEveryCallUsesAdminHeaders(calls);
    return result;
  };

  await t.test("search by name, email, and phone case-insensitively", async () => {
    assert.deepEqual(
      (await run({ search: "alice" })).operators.map((operator) => operator.id),
      ["op-1"],
    );
    assert.deepEqual(
      (await run({ search: "BOB@EXAMPLE" })).operators.map(
        (operator) => operator.id,
      ),
      ["op-2"],
    );
    assert.deepEqual(
      (await run({ search: "0193333" })).operators.map(
        (operator) => operator.id,
      ),
      ["op-3"],
    );
    assert.deepEqual((await run({ search: "nobody" })).operators, []);
  });

  await t.test("status active excludes banned and missing-banned records", async () => {
    const active = await run({ status: "active" });
    assert.deepEqual(
      active.operators.map((operator) => operator.id),
      ["op-3", "op-1"],
    );
    const banned = await run({ status: "banned" });
    assert.deepEqual(
      banned.operators.map((operator) => operator.id),
      ["op-2"],
    );
  });

  await t.test("pagination slices sorted results and reports metadata", async () => {
    const firstPage = await run({ page: "1", limit: "2" });
    assert.deepEqual(
      firstPage.operators.map((operator) => operator.id),
      ["op-3", "op-2"],
    );
    assert.deepEqual(firstPage.pagination, {
      page: 1,
      limit: 2,
      total: 3,
      totalPages: 2,
    });

    const secondPage = await run({ page: "2", limit: "2" });
    assert.deepEqual(
      secondPage.operators.map((operator) => operator.id),
      ["op-1"],
    );
    assert.deepEqual(secondPage.pagination, {
      page: 2,
      limit: 2,
      total: 3,
      totalPages: 2,
    });

    const beyond = await run({ page: "5", limit: "2" });
    assert.deepEqual(beyond.operators, []);
    assert.deepEqual(beyond.pagination, {
      page: 5,
      limit: 2,
      total: 3,
      totalPages: 2,
    });
  });

  await t.test("accepts limit 100", async () => {
    const result = await run({ limit: "100" });
    assert.equal(result.pagination.limit, 100);
  });

  await t.test("invalid query parameters return 400", async () => {
    const invalidQueries: unknown[] = [
      { page: "0" },
      { page: "-1" },
      { page: "1.5" },
      { page: "abc" },
      { limit: "0" },
      { limit: "101" },
      { limit: "abc" },
      { status: "ACTIVE" },
      { search: ["a", "b"] },
      { page: ["1", "2"] },
      { sort: "name" },
      { unknown: "value" },
    ];

    for (const query of invalidQueries) {
      const { gateway, calls } = createFakeGateway({ users });
      const service = createOperatorService({ auth: gateway });
      await assertAppError(
        service.listOperators(adminHeaders(), query),
        400,
      );
      assert.deepEqual(
        calls.map((call) => call.method),
        ["getSession"],
      );
    }
  });
});

test("listOperators fails instead of silently returning an empty list", async (t) => {
  await t.test("provider error", async () => {
    const { gateway } = createFakeGateway({
      users: [makeUser()],
      fail: { listUsers: new Error("adapter failed") },
    });
    const service = createOperatorService({ auth: gateway });

    await assertAppError(
      service.listOperators(adminHeaders(), {}),
      500,
      "Failed to retrieve operators",
    );
  });

  await t.test("incomplete page", async () => {
    const { gateway } = createFakeGateway({
      users: [makeUser({ id: "op-1" }), makeUser({ id: "op-2" })],
    });
    const failingGateway: OperatorAuthGateway = {
      ...gateway,
      listUsers: async () => ({ users: [], total: 2 }),
    };
    const service = createOperatorService({ auth: failingGateway });

    await assertAppError(
      service.listOperators(adminHeaders(), {}),
      500,
      "Failed to retrieve operators",
    );
  });

  await t.test("malformed response", async () => {
    const { gateway } = createFakeGateway();
    const malformedGateway: OperatorAuthGateway = {
      ...gateway,
      listUsers: async () =>
        ({ users: [], total: -1 }) as unknown as {
          users: OperatorUserRecord[];
          total: number;
        },
    };
    const service = createOperatorService({ auth: malformedGateway });

    await assertAppError(
      service.listOperators(adminHeaders(), {}),
      500,
      "Failed to retrieve operators",
    );
  });
});

test("getOperator returns safe details only for explicit Operators", async (t) => {
  await t.test("success", async () => {
    const operator = makeUser({ id: "operator-1" });
    const { gateway, calls } = createFakeGateway({ users: [operator] });
    const service = createOperatorService({
      auth: gateway,
      getLifecycleStatuses: async () => new Map(),
    });

    test("deactivation retry preserves request lifecycle and collection/payment data", async () => {
      const target = makeUser({ id: "operator-retry" });
      const terminalStatuses = ["COMPLETED", "CANCELLED", "REJECTED"] as const;
      const requests = [
        ...DEACTIVATION_UNASSIGN_STATUSES.map((requestStatus) => ({
          requestStatus,
          operatorId: target.id as string | null,
          paymentStatus: "PENDING",
          assignmentHistory: [] as Array<Record<string, unknown>>,
          collectionData: { weight: 12, note: "keep" },
          collectedByOperatorId: target.id,
        })),
        ...terminalStatuses.map((requestStatus) => ({
          requestStatus,
          operatorId: target.id as string | null,
          paymentStatus: "PAID",
          assignmentHistory: [] as Array<Record<string, unknown>>,
          collectionData: { weight: 7, note: "terminal" },
          collectedByOperatorId: target.id,
        })),
      ];
      const originalStatuses = requests.map((request) => request.requestStatus);
      const { gateway } = createFakeGateway({
        users: [target],
        failQueue: {
          setBanned: [new Error("Better Auth unavailable"), undefined],
        },
      });
      const lifecycleStatuses: string[] = [];
      const service = createOperatorService({
        auth: gateway,
        withLocks: async (_ids, operation) =>
          operation({
            assertOwned: async () => {},
            setStatus: async (status) => {
              lifecycleStatuses.push(status);
            },
            runFenced: (action) => action(),
          }),
        unassignRequests: async ({ operatorId, changedBy, now }) => {
          let changed = 0;
          for (const request of requests) {
            if (
              request.operatorId !== operatorId ||
              !DEACTIVATION_UNASSIGN_STATUSES.includes(
                request.requestStatus as (typeof DEACTIVATION_UNASSIGN_STATUSES)[number],
              )
            ) {
              continue;
            }
            request.operatorId = null;
            request.assignmentHistory.push({
              action: "UNASSIGNED",
              previousOperatorId: operatorId,
              operatorId: null,
              changedBy,
              reason: "Operator deactivated",
              createdAt: now,
            });
            changed += 1;
          }
          return changed;
        },
        countEligibleAssignedRequests: async () =>
          requests.filter(
            (request) =>
              request.operatorId === target.id &&
              DEACTIVATION_UNASSIGN_STATUSES.includes(
                request.requestStatus as (typeof DEACTIVATION_UNASSIGN_STATUSES)[number],
              ),
          ).length,
      });

      await assertAppError(
        service.deactivateOperator(adminHeaders(), target.id),
        503,
        /retry deactivation/,
      );
      for (const [index, request] of requests.entries()) {
        const eligible = DEACTIVATION_UNASSIGN_STATUSES.includes(
          request.requestStatus as (typeof DEACTIVATION_UNASSIGN_STATUSES)[number],
        );
        assert.equal(request.requestStatus, originalStatuses[index]);
        assert.equal(request.operatorId, eligible ? null : target.id);
        assert.equal(request.assignmentHistory.length, eligible ? 1 : 0);
        assert.equal(request.assignmentHistory[0]?.action, eligible ? "UNASSIGNED" : undefined);
        assert.equal(request.paymentStatus, eligible ? "PENDING" : "PAID");
        assert.deepEqual(
          request.collectionData,
          eligible ? { weight: 12, note: "keep" } : { weight: 7, note: "terminal" },
        );
        assert.equal(request.collectedByOperatorId, target.id);
      }

      const result = await service.deactivateOperator(adminHeaders(), target.id);
      assert.equal(result.isActive, false);
      assert.equal(lifecycleStatuses.filter((status) => status === "DEACTIVATING").length, 2);
      for (const [index, request] of requests.entries()) {
        const eligible = DEACTIVATION_UNASSIGN_STATUSES.includes(
          request.requestStatus as (typeof DEACTIVATION_UNASSIGN_STATUSES)[number],
        );
        assert.equal(request.requestStatus, originalStatuses[index]);
        assert.equal(request.assignmentHistory.length, eligible ? 1 : 0);
        assert.equal(request.operatorId, eligible ? null : target.id);
      }
    });

    const result = await service.getOperator(adminHeaders(), "operator-1");

    assertSafeOperator(result);
    assert.equal(result.id, "operator-1");
    assert.equal(result.status, "active");
    assert.equal("password" in result, false);
    assert.equal("session" in result, false);
    assert.equal("credential" in result, false);
    assert.deepEqual(
      calls.map((call) => call.method),
      ["getSession", "getUser"],
    );
    assertEveryCallUsesAdminHeaders(calls);
  });

  test("operator deactivation unassigns before Better Auth ban and can be retried after failure", async (t) => {
    const target = makeUser({ id: "operator-deactivate" });

    await t.test("keeps deactivation successful only after unassignment and ban", async () => {
      const { gateway, calls } = createFakeGateway({ users: [target] });
      const lifecycleStatuses: string[] = [];
      const unassignArgs: unknown[] = [];
      const service = createOperatorService({
        auth: gateway,
        withLocks: async (_ids, operation) =>
          operation({
            assertOwned: async () => {},
            setStatus: async (status) => {
              lifecycleStatuses.push(status);
            },
            runFenced: (action) => action(),
          }),
        unassignRequests: async (input) => {
          unassignArgs.push(input);
          return 5;
        },
        countEligibleAssignedRequests: async () => 0,
      });

      const result = await service.deactivateOperator(
        adminHeaders(),
        target.id,
      );

      assert.equal(result.isActive, false);
      assert.deepEqual(lifecycleStatuses, ["DEACTIVATING", "DEACTIVATED"]);
      assert.equal(unassignArgs.length, 1);
      assert.deepEqual(
        {
          operatorId: (unassignArgs[0] as { operatorId: string }).operatorId,
          changedBy: (unassignArgs[0] as { changedBy: string }).changedBy,
        },
        { operatorId: target.id, changedBy: "admin-id" },
      );
      assert.ok((unassignArgs[0] as { now: Date }).now instanceof Date);
      assert.deepEqual(
        calls.map((call) => call.method),
        ["getSession", "getUser", "setBanned"],
      );
    });

    await t.test("does not ban on unassignment failure and leaves a retryable pending state", async () => {
      const { gateway, calls } = createFakeGateway({ users: [target] });
      const lifecycleStatuses: string[] = [];
      let shouldFail = true;
      const service = createOperatorService({
        auth: gateway,
        withLocks: async (_ids, operation) =>
          operation({
            assertOwned: async () => {},
            setStatus: async (status) => {
              lifecycleStatuses.push(status);
            },
            runFenced: (action) => action(),
          }),
        unassignRequests: async () => {
          if (shouldFail) {
            shouldFail = false;
            throw new Error("MongoDB unavailable");
          }
          return 0;
        },
        countEligibleAssignedRequests: async () => 0,
      });

      await assertAppError(
        service.deactivateOperator(adminHeaders(), target.id),
        503,
        /retry deactivation/,
      );
      assert.deepEqual(lifecycleStatuses, ["DEACTIVATING"]);
      assert.deepEqual(
        calls.map((call) => call.method),
        ["getSession", "getUser"],
      );
      const retried = await service.deactivateOperator(
        adminHeaders(),
        target.id,
      );
      assert.equal(retried.isActive, false);
      assert.deepEqual(lifecycleStatuses, [
        "DEACTIVATING",
        "DEACTIVATING",
        "DEACTIVATED",
      ]);
    });

    await t.test("retries safely after lock release failure", async () => {
      const { gateway } = createFakeGateway({ users: [target] });
      let lockAttempts = 0;
      let unassignAttempts = 0;
      const service = createOperatorService({
        auth: gateway,
        withLocks: async (_ids, operation) => {
          const result = await operation({
            assertOwned: async () => {},
            setStatus: async () => {},
            runFenced: (action) => action(),
          });
          lockAttempts += 1;
          if (lockAttempts === 1) {
            throw new AppError(
              503,
              "Operator lifecycle operation completed but its lock could not be released",
            );
          }
          return result;
        },
        unassignRequests: async () => {
          unassignAttempts += 1;
          return 0;
        },
        countEligibleAssignedRequests: async () => 0,
      });

      await assertAppError(
        service.deactivateOperator(adminHeaders(), target.id),
        503,
        /lock could not be released/,
      );
      const retried = await service.deactivateOperator(
        adminHeaders(),
        target.id,
      );
      assert.equal(retried.isActive, false);
      assert.equal(lockAttempts, 2);
      assert.equal(unassignAttempts, 2);
    });
  });

  await t.test("non-Operators return 404", async () => {
    for (const role of ["customer", "admin", undefined, "superadmin"]) {
      const { gateway } = createFakeGateway({
        users: [makeUser({ id: "target", role })],
      });
      const service = createOperatorService({ auth: gateway });
      await assertAppError(
        service.getOperator(adminHeaders(), "target"),
        404,
        "Operator not found",
      );
    }
  });

  await t.test("missing Operator returns 404", async () => {
    const { gateway } = createFakeGateway();
    const service = createOperatorService({ auth: gateway });
    await assertAppError(
      service.getOperator(adminHeaders(), "missing"),
      404,
      "Operator not found",
    );
  });

  await t.test("missing operatorId returns 400", async () => {
    const { gateway, calls } = createFakeGateway();
    const service = createOperatorService({ auth: gateway });
    await assertAppError(service.getOperator(adminHeaders(), "  "), 400);
    assert.deepEqual(
      calls.map((call) => call.method),
      ["getSession"],
    );
  });
});

test("updateOperator updates only whitelisted profile fields of an Operator", async (t) => {
  await t.test("name and phoneNumber", async () => {
    const operator = makeUser({ id: "operator-1" });
    const { gateway, calls } = createFakeGateway({ users: [operator] });
    const service = createOperatorService({ auth: gateway });

    const updated = await service.updateOperator(adminHeaders(), "operator-1", {
      name: "  Updated Name ",
      phoneNumber: " 01812345678 ",
    });

    assertSafeOperator(updated);
    assert.equal(updated.name, "Updated Name");
    assert.equal(updated.phoneNumber, "01812345678");
    assert.deepEqual(
      calls.map((call) => call.method),
      ["getSession", "getUser", "updateProfile"],
    );
    assert.deepEqual(calls[2]?.args, [
      "operator-1",
      { name: "Updated Name", phoneNumber: "01812345678" },
    ]);
    assertEveryCallUsesAdminHeaders(calls);
  });

  await t.test("single fields", async () => {
    const operator = makeUser({ id: "operator-1" });
    const { gateway, calls } = createFakeGateway({ users: [operator] });
    const service = createOperatorService({ auth: gateway });

    const nameOnly = await service.updateOperator(
      adminHeaders(),
      "operator-1",
      { name: "Only Name" },
    );
    assert.equal(nameOnly.name, "Only Name");
    assert.deepEqual(calls[2]?.args, ["operator-1", { name: "Only Name" }]);

    const phoneOnly = await service.updateOperator(
      adminHeaders(),
      "operator-1",
      { phoneNumber: "01812345678" },
    );
    assert.equal(phoneOnly.phoneNumber, "01812345678");
    assert.deepEqual(calls[5]?.args, [
      "operator-1",
      { phoneNumber: "01812345678" },
    ]);
  });

  await t.test("rejects empty and unsupported payloads", async () => {
    const operator = makeUser({ id: "operator-1" });
    const { gateway, calls } = createFakeGateway({ users: [operator] });
    const service = createOperatorService({ auth: gateway });

    const invalidPayloads: unknown[] = [
      null,
      [],
      {},
      { email: "new@example.com" },
      { password: "newpassword" },
      { role: "admin" },
      { banned: true },
      { status: "banned" },
      { banReason: "reason" },
      { banExpires: null },
      { name: "   " },
      { phoneNumber: "12345" },
    ];

    for (const payload of invalidPayloads) {
      await assertAppError(
        service.updateOperator(adminHeaders(), "operator-1", payload),
        400,
      );
    }
    assert.equal(
      calls.some((call) => call.method === "updateProfile"),
      false,
    );
  });

  await t.test("non-Operators and missing Operators return 404", async () => {
    for (const target of [
      makeUser({ id: "target", role: "customer" }),
      makeUser({ id: "target", role: "admin" }),
      makeUser({ id: "target", role: undefined }),
    ]) {
      const { gateway, calls } = createFakeGateway({ users: [target] });
      const service = createOperatorService({ auth: gateway });
      await assertAppError(
        service.updateOperator(adminHeaders(), "target", { name: "New Name" }),
        404,
        "Operator not found",
      );
      assert.equal(
        calls.some((call) => call.method === "updateProfile"),
        false,
      );
    }

    const { gateway } = createFakeGateway();
    const service = createOperatorService({ auth: gateway });
    await assertAppError(
      service.updateOperator(adminHeaders(), "missing", { name: "New Name" }),
      404,
      "Operator not found",
    );
  });

  await t.test("provider update failure maps safely", async () => {
    const operator = makeUser({ id: "operator-1" });
    const { gateway } = createFakeGateway({
      users: [operator],
      fail: { updateProfile: new Error("update failed") },
    });
    const service = createOperatorService({ auth: gateway });

    await assertAppError(
      service.updateOperator(adminHeaders(), "operator-1", {
        name: "Updated Name",
      }),
      500,
      "Failed to update operator",
    );
  });
});

test("OperatorProfileUpdate sent to gateway never contains email, role, or ban fields", async () => {
  const operator = makeUser({ id: "operator-1" });
  const { gateway, calls } = createFakeGateway({ users: [operator] });
  const service = createOperatorService({ auth: gateway });

  await service.updateOperator(adminHeaders(), "operator-1", {
    name: "Updated Name",
    phoneNumber: "01812345678",
  });

  const profileCall = calls.find((call) => call.method === "updateProfile");
  const profileData = profileCall?.args[1] as OperatorProfileUpdate;
  assert.deepEqual(Object.keys(profileData).sort(), ["name", "phoneNumber"]);
});
