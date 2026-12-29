import assert from "node:assert/strict";
import test from "node:test";
import { memoryAdapter } from "better-auth/adapters/memory";
import { betterAuth } from "better-auth";
import { admin } from "better-auth/plugins/admin";
import { adminPluginOptions } from "./admin-plugin.js";

interface TestUserRecord {
  id: string;
  email: string;
  name: string;
  role?: string;
  banned?: boolean;
  [key: string]: unknown;
}

interface TestSessionRecord {
  id: string;
  userId: string;
  token: string;
  [key: string]: unknown;
}

interface TestDb {
  user: TestUserRecord[];
  session: TestSessionRecord[];
  account: Record<string, unknown>[];
  verification: Record<string, unknown>[];
  [key: string]: unknown[];
}

interface RequestOptions {
  method?: string;
  body?: Record<string, unknown>;
  cookie?: string;
}

interface SignUpResponse {
  user: TestUserRecord;
}

interface ErrorResponse {
  code?: string;
  message?: string;
}

const BASE_URL = "http://localhost:3000";
const DEFAULT_PASSWORD = "password123";

const createTestAuth = () => {
  const db: TestDb = {
    user: [],
    session: [],
    account: [],
    verification: [],
  };
  const auth = betterAuth({
    database: memoryAdapter(db),
    secret: "test-secret-that-is-at-least-32-characters-long",
    baseURL: BASE_URL,
    emailAndPassword: { enabled: true },
    plugins: [admin(adminPluginOptions)],
    rateLimit: { enabled: false },
    logger: { disabled: true },
  });
  return { auth, db };
};

type TestAuth = ReturnType<typeof createTestAuth>["auth"];
type TestDbRef = ReturnType<typeof createTestAuth>["db"];

const authRequest = async (
  auth: TestAuth,
  path: string,
  options: RequestOptions = {},
): Promise<Response> => {
  const headers = new Headers({ origin: BASE_URL });
  if (options.body !== undefined) {
    headers.set("content-type", "application/json");
  }
  if (options.cookie) {
    headers.set("cookie", options.cookie);
  }

  return auth.handler(
    new Request(`${BASE_URL}/api/auth${path}`, {
      method: options.method ?? "POST",
      headers,
      body:
        options.body === undefined ? undefined : JSON.stringify(options.body),
    }),
  );
};

const readJson = async <T>(response: Response): Promise<T> =>
  (await response.json()) as T;

const readSessionCookie = (response: Response): string => {
  const setCookies = response.headers.getSetCookie();
  assert.ok(
    setCookies.length > 0,
    "expected Better Auth to set a session cookie",
  );
  return setCookies.map((cookie) => cookie.split(";")[0]).join("; ");
};

const signUp = async (
  auth: TestAuth,
  email: string,
  extra: Record<string, unknown> = {},
): Promise<Response> =>
  authRequest(auth, "/sign-up/email", {
    body: {
      name: "Test User",
      email,
      password: DEFAULT_PASSWORD,
      ...extra,
    },
  });

const signUpAndGetUser = async (
  auth: TestAuth,
  db: TestDbRef,
  email: string,
  extra: Record<string, unknown> = {},
): Promise<TestUserRecord> => {
  const response = await signUp(auth, email, extra);
  assert.equal(response.status, 200, `expected ${email} to sign up`);
  const body = await readJson<SignUpResponse>(response);
  const stored = db.user.find((user) => user.id === body.user.id);
  assert.ok(stored, `expected ${email} to be stored`);
  return stored;
};

const signIn = async (
  auth: TestAuth,
  email: string,
  password = DEFAULT_PASSWORD,
): Promise<string> => {
  const response = await authRequest(auth, "/sign-in/email", {
    body: { email, password },
  });
  assert.equal(response.status, 200, `expected ${email} to sign in`);
  return readSessionCookie(response);
};

test("admin plugin options define the canonical application roles", () => {
  assert.equal(adminPluginOptions.defaultRole, "customer");
  assert.deepEqual(adminPluginOptions.adminRoles, ["admin"]);
  assert.deepEqual(Object.keys(adminPluginOptions.roles ?? {}).sort(), [
    "admin",
    "customer",
    "operator",
  ]);

  const adminPermissions = {
    user: ["create", "set-role", "ban", "set-password"],
    session: ["revoke"],
  };

  assert.equal(
    adminPluginOptions.roles?.admin?.authorize(adminPermissions).success,
    true,
  );
  assert.equal(
    adminPluginOptions.roles?.operator?.authorize(adminPermissions).success,
    false,
  );
  assert.equal(
    adminPluginOptions.roles?.customer?.authorize(adminPermissions).success,
    false,
  );
});

test("admin plugin keeps role and ban fields server-managed", () => {
  const plugin = admin(adminPluginOptions);
  const userFields = plugin.schema?.user?.fields;

  assert.equal(userFields?.role.input, false);
  assert.equal(userFields?.banned.input, false);
  assert.equal(userFields?.banned.defaultValue, false);
});

test("public sign-up creates a customer account by default", async () => {
  const { auth, db } = createTestAuth();

  const response = await signUp(auth, "default-role@example.com");
  assert.equal(response.status, 200);
  const body = await readJson<SignUpResponse>(response);
  assert.equal(body.user.role, "customer");
  assert.equal(db.user.length, 1);
  assert.equal(db.user[0]?.role, "customer");

  const sessionResponse = await authRequest(auth, "/get-session", {
    method: "GET",
    cookie: readSessionCookie(response),
  });
  assert.equal(sessionResponse.status, 200);
  const sessionBody = await readJson<{ user: TestUserRecord }>(sessionResponse);
  assert.equal(sessionBody.user.role, "customer");
});

test("public sign-up rejects client-supplied admin and operator roles", async () => {
  const { auth, db } = createTestAuth();

  for (const role of ["admin", "operator"] as const) {
    const response = await signUp(auth, `${role}-attempt@example.com`, { role });
    assert.equal(response.status, 400);
    const body = await readJson<ErrorResponse>(response);
    assert.equal(body.code, "FIELD_NOT_ALLOWED");
    assert.match(body.message ?? "", /role is not allowed to be set/);
    assert.equal(db.user.length, 0);
  }
});

test("operator and customer accounts cannot perform privileged admin plugin operations", async () => {
  const { auth, db } = createTestAuth();

  const adminUser = await signUpAndGetUser(auth, db, "admin@example.com");
  adminUser.role = "admin";
  const adminCookie = await signIn(auth, "admin@example.com");

  const operatorUser = await signUpAndGetUser(auth, db, "operator@example.com");
  const customerUser = await signUpAndGetUser(auth, db, "customer@example.com");
  const victimUser = await signUpAndGetUser(auth, db, "victim@example.com");

  const promoteResponse = await authRequest(auth, "/admin/set-role", {
    cookie: adminCookie,
    body: { userId: operatorUser.id, role: "operator" },
  });
  assert.equal(promoteResponse.status, 200);
  const promotedBody = await readJson<SignUpResponse>(promoteResponse);
  assert.equal(promotedBody.user.role, "operator");

  const operatorCookie = await signIn(auth, "operator@example.com");
  const customerCookie = await signIn(auth, "customer@example.com");

  const attackers = [
    { role: "operator" as const, cookie: operatorCookie },
    { role: "customer" as const, cookie: customerCookie },
  ];

  for (const attacker of attackers) {
    const privilegedRequests: Array<{
      name: string;
      method: string;
      path: string;
      body?: Record<string, unknown>;
    }> = [
      {
        name: "set-role",
        method: "POST",
        path: "/admin/set-role",
        body: { userId: victimUser.id, role: "admin" },
      },
      {
        name: "create-user",
        method: "POST",
        path: "/admin/create-user",
        body: {
          email: `created-by-${attacker.role}@example.com`,
          password: DEFAULT_PASSWORD,
          name: "Created User",
        },
      },
      {
        name: "ban-user",
        method: "POST",
        path: "/admin/ban-user",
        body: { userId: victimUser.id, banReason: "test" },
      },
      {
        name: "list-users",
        method: "GET",
        path: "/admin/list-users",
      },
      {
        name: "remove-user",
        method: "POST",
        path: "/admin/remove-user",
        body: { userId: victimUser.id },
      },
      {
        name: "set-user-password",
        method: "POST",
        path: "/admin/set-user-password",
        body: { userId: victimUser.id, newPassword: "changedpassword123" },
      },
    ];

    for (const endpoint of privilegedRequests) {
      const response = await authRequest(auth, endpoint.path, {
        method: endpoint.method,
        body: endpoint.body,
        cookie: attacker.cookie,
      });
      assert.equal(
        response.status,
        403,
        `${attacker.role} must be denied ${endpoint.name}`,
      );
      const body = await readJson<ErrorResponse>(response);
      assert.ok(
        body.message,
        `${endpoint.name} should return an error message`,
      );
    }
  }

  assert.equal(db.user.length, 4);
  assert.equal(
    db.user.find((user) => user.id === adminUser.id)?.role,
    "admin",
  );
  assert.equal(
    db.user.find((user) => user.id === operatorUser.id)?.role,
    "operator",
  );
  assert.equal(
    db.user.find((user) => user.id === customerUser.id)?.role,
    "customer",
  );

  const storedVictim = db.user.find((user) => user.id === victimUser.id);
  assert.ok(storedVictim);
  assert.equal(storedVictim.role, "customer");
  assert.notEqual(storedVictim.banned, true);
  assert.equal(
    db.user.some((user) => user.email.startsWith("created-by-")),
    false,
  );

  const victimSignIn = await authRequest(auth, "/sign-in/email", {
    body: { email: "victim@example.com", password: DEFAULT_PASSWORD },
  });
  assert.equal(
    victimSignIn.status,
    200,
    "victim password must remain unchanged",
  );
});

test("banned users cannot establish new sessions", async () => {
  const { auth, db } = createTestAuth();

  const adminUser = await signUpAndGetUser(auth, db, "ban-admin@example.com");
  adminUser.role = "admin";
  const adminCookie = await signIn(auth, "ban-admin@example.com");

  const bannedUser = await signUpAndGetUser(auth, db, "banned@example.com");
  assert.ok(
    db.session.some((session) => session.userId === bannedUser.id),
    "expected sign-up to create a session",
  );

  const banResponse = await authRequest(auth, "/admin/ban-user", {
    cookie: adminCookie,
    body: { userId: bannedUser.id, banReason: "Deactivated" },
  });
  assert.equal(banResponse.status, 200);
  const banBody = await readJson<SignUpResponse>(banResponse);
  assert.equal(banBody.user.banned, true);

  const storedBanned = db.user.find((user) => user.id === bannedUser.id);
  assert.ok(storedBanned);
  assert.equal(storedBanned.banned, true);
  assert.equal(
    db.session.some((session) => session.userId === bannedUser.id),
    false,
    "banning should revoke existing sessions",
  );

  const signInResponse = await authRequest(auth, "/sign-in/email", {
    body: { email: "banned@example.com", password: DEFAULT_PASSWORD },
  });
  assert.equal(signInResponse.status, 403);
  const signInBody = await readJson<ErrorResponse>(signInResponse);
  assert.equal(signInBody.code, "BANNED_USER");
  assert.equal(
    db.session.some((session) => session.userId === bannedUser.id),
    false,
    "a banned user must not get a new session",
  );
});
