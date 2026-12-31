import assert from "node:assert/strict";
import test from "node:test";
import { memoryAdapter } from "better-auth/adapters/memory";
import { betterAuth } from "better-auth";
import { admin } from "better-auth/plugins/admin";
import AppError from "../../errors/AppError.js";
import { adminPluginOptions } from "../../config/admin-plugin.js";
import { createOperatorAuthGateway } from "./operator.auth.js";
import { createOperatorService } from "./operator.service.js";
import type {
  OperatorAuthGateway,
  OperatorBetterAuthApi,
} from "./operator.interface.js";

interface TestUserRecord {
  id: string;
  email: string;
  name: string;
  role?: string;
  banned?: boolean;
  banReason?: string | null;
  banExpires?: Date | string | null;
  phoneNumber?: string;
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
    user: {
      additionalFields: {
        phoneNumber: {
          type: "string",
          required: false,
          input: true,
        },
      },
    },
    plugins: [admin(adminPluginOptions)],
    rateLimit: { enabled: false },
    logger: { disabled: true },
  });
  return { auth, db };
};

type TestAuth = ReturnType<typeof createTestAuth>["auth"];

interface RequestOptions {
  method?: string;
  body?: Record<string, unknown>;
  cookie?: string;
}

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

const readSessionCookie = (response: Response): string => {
  const setCookies = response.headers.getSetCookie();
  assert.ok(setCookies.length > 0, "expected Better Auth to set a session cookie");
  return setCookies.map((cookie) => cookie.split(";")[0]).join("; ");
};

const signUp = async (
  auth: TestAuth,
  email: string,
  name = "Test User",
  password = DEFAULT_PASSWORD,
): Promise<TestUserRecord> => {
  const response = await authRequest(auth, "/sign-up/email", {
    body: { name, email, password },
  });
  assert.equal(response.status, 200, `expected ${email} to sign up`);
  const body = (await response.json()) as { user: TestUserRecord };
  return body.user;
};

const signIn = async (
  auth: TestAuth,
  email: string,
  password = DEFAULT_PASSWORD,
): Promise<{ response: Response; cookie?: string }> => {
  const response = await authRequest(auth, "/sign-in/email", {
    body: { email, password },
  });
  if (response.status !== 200) {
    return { response };
  }
  return { response, cookie: readSessionCookie(response) };
};

const setupAdmin = async () => {
  const { auth, db } = createTestAuth();
  const adminUser = await signUp(auth, "admin@example.com", "Admin User");
  const storedAdmin = db.user.find((user) => user.id === adminUser.id);
  assert.ok(storedAdmin);
  storedAdmin.role = "admin";
  const signInResult = await signIn(auth, "admin@example.com");
  assert.equal(signInResult.response.status, 200);
  assert.ok(signInResult.cookie);

  const gateway = createOperatorAuthGateway(
    auth.api as unknown as OperatorBetterAuthApi,
  );
  return {
    auth,
    db,
    adminCookie: signInResult.cookie,
    adminHeaders: new Headers({ cookie: signInResult.cookie }),
    gateway,
  };
};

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

test("create, list, view, and update work through the real Better Auth Admin API", async () => {
  const { auth, db, adminHeaders, gateway } = await setupAdmin();
  const service = createOperatorService({
    auth: gateway,
    getLifecycleStatuses: async () => new Map(),
  });

  const created = await service.createOperator(adminHeaders, {
    name: "  New Operator ",
    email: "  NEW.OPERATOR@Example.com ",
    phoneNumber: " 01712345678 ",
    password: "strongpass",
  });

  assert.equal(created.role, "operator");
  assert.equal(created.name, "New Operator");
  assert.equal(created.email, "new.operator@example.com");
  assert.equal(created.phoneNumber, "01712345678");
  assert.equal(created.status, "active");
  assert.equal(created.isActive, true);

  const stored = db.user.find((user) => user.id === created.id);
  assert.equal(stored?.role, "operator");
  assert.equal(stored?.banned, false);
  assert.equal(
    db.account.filter(
      (account) =>
        account.userId === created.id && account.providerId === "credential",
    ).length,
    1,
  );

  const signInResult = await signIn(
    auth,
    "new.operator@example.com",
    "strongpass",
  );
  assert.equal(signInResult.response.status, 200);

  const listed = await service.listOperators(adminHeaders, {
    search: "new.operator",
    status: "active",
  });
  assert.deepEqual(
    listed.operators.map((operator) => operator.id),
    [created.id],
  );
  assert.equal(listed.pagination.total, 1);

  const details = await service.getOperator(adminHeaders, created.id);
  assert.equal(details.id, created.id);

  const updated = await service.updateOperator(adminHeaders, created.id, {
    name: "Updated Operator",
    phoneNumber: "01812345678",
  });
  assert.equal(updated.name, "Updated Operator");
  assert.equal(updated.phoneNumber, "01812345678");

  const duplicateCountBefore = db.user.length;
  await assertAppError(
    service.createOperator(adminHeaders, {
      name: "Duplicate Operator",
      email: "new.operator@example.com",
      phoneNumber: "01712345678",
      password: "strongpass",
    }),
    409,
    /already exists/,
  );
  assert.equal(db.user.length, duplicateCountBefore);

  const customer = await signUp(auth, "existing.customer@example.com");
  await assertAppError(
    service.createOperator(adminHeaders, {
      name: "Duplicate Customer",
      email: customer.email,
      phoneNumber: "01712345678",
      password: "strongpass",
    }),
    409,
    /conversion endpoint/,
  );
});

test("conversion replaces the password, keeps the same user ID, and revokes old sessions", async () => {
  const { auth, db, adminHeaders, gateway } = await setupAdmin();
  const service = createOperatorService({ auth: gateway });
  const customer = await signUp(auth, "customer@example.com", "Customer User");
  const customerSignIn = await signIn(auth, "customer@example.com");
  assert.equal(customerSignIn.response.status, 200);
  assert.ok(customerSignIn.cookie);

  const userCountBefore = db.user.length;
  const converted = await service.convertCustomer(
    adminHeaders,
    {
      userId: customer.id,
      name: "Converted Operator",
      phoneNumber: "01712345678",
      password: "newpassword123",
    },
  );

  assert.equal(converted.id, customer.id);
  assert.equal(converted.role, "operator");
  assert.equal(converted.name, "Converted Operator");
  assert.equal(converted.phoneNumber, "01712345678");
  assert.equal(converted.status, "active");
  assert.equal(db.user.length, userCountBefore);

  const storedCustomer = db.user.find((user) => user.id === customer.id);
  assert.equal(storedCustomer?.role, "operator");
  assert.equal(storedCustomer?.name, "Converted Operator");
  assert.equal(storedCustomer?.phoneNumber, "01712345678");

  const credentialAccounts = db.account.filter(
    (account) =>
      account.userId === customer.id && account.providerId === "credential",
  );
  assert.equal(credentialAccounts.length, 1);

  const oldSession = await auth.api.getSession({
    headers: new Headers({ cookie: customerSignIn.cookie }),
  });
  assert.equal(oldSession, null);

  const oldPasswordSignIn = await signIn(auth, "customer@example.com", DEFAULT_PASSWORD);
  assert.notEqual(oldPasswordSignIn.response.status, 200);

  const newPasswordSignIn = await signIn(
    auth,
    "customer@example.com",
    "newpassword123",
  );
  assert.equal(newPasswordSignIn.response.status, 200);
});

test("conversion retry does not create a duplicate credential account", async () => {
  const { auth, db, adminHeaders, gateway } = await setupAdmin();
  const customer = await signUp(auth, "retry@example.com", "Retry Customer");
  const headers = adminHeaders;

  let failRoleOnce = true;
  const flakyGateway: OperatorAuthGateway = {
    ...gateway,
    setRole: async (callHeaders, userId, role) => {
      if (failRoleOnce && role === "operator") {
        failRoleOnce = false;
        throw new Error("simulated role failure");
      }
      return gateway.setRole(callHeaders, userId, role);
    },
  };
  const service = createOperatorService({ auth: flakyGateway });
  const payload = {
    userId: customer.id,
    name: "Retry Operator",
    phoneNumber: "01712345678",
    password: "newpassword123",
  };

  await assertAppError(
    service.convertCustomer(headers, payload),
    500,
    "Conversion did not complete: failed to change the account role",
  );

  const storedAfterFailure = db.user.find((user) => user.id === customer.id);
  assert.equal(storedAfterFailure?.role, "customer");
  assert.equal(storedAfterFailure?.name, "Retry Customer");
  assert.equal(
    db.account.filter(
      (account) =>
        account.userId === customer.id && account.providerId === "credential",
    ).length,
    1,
  );

  const converted = await service.convertCustomer(headers, payload);
  assert.equal(converted.id, customer.id);
  assert.equal(converted.role, "operator");
  assert.equal(converted.name, "Retry Operator");
  assert.equal(
    db.account.filter(
      (account) =>
        account.userId === customer.id && account.providerId === "credential",
    ).length,
    1,
  );

  const newPasswordSignIn = await signIn(
    auth,
    "retry@example.com",
    "newpassword123",
  );
  assert.equal(newPasswordSignIn.response.status, 200);
});

test("converting a banned Google-only Customer preserves OAuth, ban fields, and adds credentials", async () => {
  const { auth, db, adminHeaders, gateway } = await setupAdmin();
  const service = createOperatorService({ auth: gateway });

  const createUser = auth.api.createUser as unknown as (options: {
    headers: Headers;
    body: { name: string; email: string; role: "customer" };
  }) => Promise<{ user: TestUserRecord }>;
  const createdResponse = await createUser({
    headers: adminHeaders,
    body: {
      name: "Google Customer",
      email: "google-customer@example.com",
      role: "customer",
    },
  });
  const googleCustomer = createdResponse.user;
  assert.ok(googleCustomer.id);

  db.account.push({
    id: "google-account-1",
    userId: googleCustomer.id,
    providerId: "google",
    accountId: "google-subject-1",
    createdAt: new Date(),
    updatedAt: new Date(),
  });

  await auth.api.banUser({
    headers: adminHeaders,
    body: {
      userId: googleCustomer.id,
      banReason: "Policy violation",
      banExpiresIn: 3600,
    },
  });

  const bannedRecord = db.user.find((user) => user.id === googleCustomer.id);
  assert.ok(bannedRecord);
  assert.equal(bannedRecord.banned, true);
  const expectedBanReason = bannedRecord.banReason;
  const expectedBanExpires = bannedRecord.banExpires;
  assert.ok(expectedBanExpires);

  db.session.push({
    id: "legacy-session-1",
    userId: googleCustomer.id,
    token: "legacy-session-token",
    expiresAt: new Date(Date.now() + 60 * 60 * 1000),
    createdAt: new Date(),
    updatedAt: new Date(),
  });

  const converted = await service.convertCustomer(adminHeaders, {
    userId: googleCustomer.id,
    name: "Google Operator",
    phoneNumber: "01712345678",
    password: "newpassword123",
  });

  assert.equal(converted.id, googleCustomer.id);
  assert.equal(converted.email, "google-customer@example.com");
  assert.equal(converted.role, "operator");
  assert.equal(converted.status, "banned");
  assert.equal(converted.isActive, false);

  const stored = db.user.find((user) => user.id === googleCustomer.id);
  assert.ok(stored);
  assert.equal(stored.role, "operator");
  assert.equal(stored.name, "Google Operator");
  assert.equal(stored.phoneNumber, "01712345678");
  assert.equal(stored.banned, true);
  assert.equal(stored.banReason, expectedBanReason);
  assert.equal(stored.banExpires, expectedBanExpires);
  assert.equal(
    db.user.filter((user) => user.email === "google-customer@example.com")
      .length,
    1,
  );

  const accounts = db.account.filter(
    (account) => account.userId === googleCustomer.id,
  );
  assert.equal(
    accounts.some((account) => account.providerId === "google"),
    true,
  );
  const credentials = accounts.filter(
    (account) => account.providerId === "credential",
  );
  assert.equal(credentials.length, 1);
  assert.equal(typeof credentials[0]?.password, "string");

  assert.equal(
    db.session.some((session) => session.userId === googleCustomer.id),
    false,
  );

  const bannedSignIn = await signIn(
    auth,
    "google-customer@example.com",
    "newpassword123",
  );
  assert.notEqual(bannedSignIn.response.status, 200);
});
