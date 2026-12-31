import AppError from "../../errors/AppError.js";
import type { ClientSession } from "mongoose";
import { createCollectionRequestRepository } from "../collection-request/collection-request.repository.js";
import OperatorLifecycleModel, {
  type OperatorLifecycleStatus,
} from "./operator-lifecycle.model.js";
import { getBetterAuthErrorInfo } from "./operator.auth.js";
import {
  withOperatorLocks,
  type OperatorLockContext,
} from "./operator-lifecycle.service.js";
import type {
  OperatorAuthGateway,
  OperatorListQuery,
  OperatorListResult,
  OperatorProfileUpdate,
  OperatorStatus,
  OperatorSessionUser,
  OperatorUserRecord,
  OperatorPagination,
  SafeOperator,
} from "./operator.interface.js";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_PATTERN = /^(?:\+?88)?01[3-9]\d{8}$/;
const MIN_PASSWORD_LENGTH = 8;
const MAX_PASSWORD_LENGTH = 128;
const MAX_LIST_LIMIT = 100;
const DEFAULT_PAGE = 1;
const DEFAULT_LIMIT = 10;
const LIST_FETCH_PAGE_SIZE = 100;
const MAX_LIST_FETCH_ITERATIONS = 1000;

const CREATE_FIELDS = new Set(["name", "email", "phoneNumber", "password"]);
const CONVERT_FIELDS = new Set(["userId", "name", "phoneNumber", "password"]);
const UPDATE_FIELDS = new Set(["name", "phoneNumber"]);
const LIST_QUERY_FIELDS = new Set(["page", "limit", "search", "status"]);

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const assertRecord = (
  value: unknown,
  message: string,
): Record<string, unknown> => {
  if (!isRecord(value)) {
    throw new AppError(400, message);
  }
  return value;
};

const rejectUnsupportedFields = (
  input: Record<string, unknown>,
  allowedFields: Set<string>,
  label: string,
): void => {
  for (const field of Object.keys(input)) {
    if (!allowedFields.has(field)) {
      throw new AppError(400, `Unsupported ${label} field: ${field}`);
    }
  }
};

const normalizeName = (value: unknown): string => {
  if (typeof value !== "string" || !value.trim()) {
    throw new AppError(400, "name is required");
  }
  return value.trim();
};

const normalizeEmail = (value: unknown): string => {
  if (typeof value !== "string" || !value.trim()) {
    throw new AppError(400, "email is required");
  }
  const email = value.trim().toLowerCase();
  if (!EMAIL_PATTERN.test(email)) {
    throw new AppError(400, "email must be a valid email address");
  }
  return email;
};

const normalizePhoneNumber = (value: unknown): string => {
  if (typeof value !== "string" || !value.trim()) {
    throw new AppError(400, "phoneNumber is required");
  }
  const phoneNumber = value.trim();
  if (!PHONE_PATTERN.test(phoneNumber)) {
    throw new AppError(400, "phoneNumber must be a valid phone number");
  }
  return phoneNumber;
};

const normalizePassword = (value: unknown): string => {
  if (typeof value !== "string" || value.length === 0) {
    throw new AppError(400, "password is required");
  }
  if (value.length < MIN_PASSWORD_LENGTH) {
    throw new AppError(
      400,
      `password must be at least ${MIN_PASSWORD_LENGTH} characters`,
    );
  }
  if (value.length > MAX_PASSWORD_LENGTH) {
    throw new AppError(
      400,
      `password must be at most ${MAX_PASSWORD_LENGTH} characters`,
    );
  }
  return value;
};

const normalizeUserId = (value: unknown, field = "userId"): string => {
  if (typeof value !== "string" || !value.trim()) {
    throw new AppError(400, `${field} is required`);
  }
  return value.trim();
};

const requireAdmin = async (
  auth: OperatorAuthGateway,
  headers: Headers,
): Promise<OperatorSessionUser> => {
  let session;
  try {
    session = await auth.getSession(headers);
  } catch {
    throw new AppError(503, "Authorization verification unavailable");
  }

  if (!session) {
    throw new AppError(401, "Authentication required");
  }
  if (session.banned !== false) {
    throw new AppError(403, "Account is deactivated");
  }
  if (session.role !== "admin") {
    throw new AppError(403, "Insufficient permissions");
  }
  return session;
};

interface AuthErrorMessages {
  fallback: string;
  duplicate?: string;
  notFound?: string;
  badRequest?: string;
}

const mapAuthError = (
  error: unknown,
  messages: AuthErrorMessages,
): AppError => {
  if (error instanceof AppError) {
    return error;
  }

  const info = getBetterAuthErrorInfo(error);

  if (
    info.code === "USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL" ||
    info.code === "USER_ALREADY_EXISTS" ||
    info.code === "11000"
  ) {
    return new AppError(
      409,
      messages.duplicate ?? "An account with this email already exists",
    );
  }
  if (info.code === "PASSWORD_TOO_SHORT") {
    return new AppError(
      400,
      `password must be at least ${MIN_PASSWORD_LENGTH} characters`,
    );
  }
  if (info.code === "PASSWORD_TOO_LONG") {
    return new AppError(
      400,
      `password must be at most ${MAX_PASSWORD_LENGTH} characters`,
    );
  }
  if (info.code === "USER_NOT_FOUND" || info.statusCode === 404) {
    return new AppError(404, messages.notFound ?? "Operator not found");
  }
  if (info.statusCode === 401) {
    return new AppError(401, "Authentication required");
  }
  if (info.statusCode === 403) {
    return new AppError(403, "Insufficient permissions");
  }
  if (info.statusCode === 409) {
    return new AppError(409, messages.duplicate ?? "Conflict");
  }
  if (info.statusCode === 400 || info.statusCode === 422) {
    return new AppError(
      400,
      messages.badRequest ?? messages.fallback,
    );
  }
  return new AppError(500, messages.fallback);
};

const getOperatorStatus = (
  user: OperatorUserRecord,
  lifecycleStatus?: OperatorLifecycleStatus,
): OperatorStatus => {
  if (lifecycleStatus === "DEACTIVATING") return "deactivating";
  if (lifecycleStatus === "DEACTIVATED") return "inactive";
  return user.banned === false ? "active" : "banned";
};

const toSafeOperator = (
  user: OperatorUserRecord,
  lifecycleStatus?: OperatorLifecycleStatus,
): SafeOperator => {
  if (user.role !== "operator") {
    throw new AppError(500, "Operator account data is invalid");
  }
  const status = getOperatorStatus(user, lifecycleStatus);
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    phoneNumber: user.phoneNumber,
    role: "operator",
    status,
    isActive: status === "active",
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
};

const parsePositiveInteger = (
  value: unknown,
  field: string,
  max?: number,
): number | undefined => {
  if (value === undefined) {
    return undefined;
  }
  if (typeof value !== "string" && typeof value !== "number") {
    throw new AppError(400, `${field} must be a positive integer`);
  }
  const text = String(value).trim();
  if (!/^\d+$/.test(text)) {
    throw new AppError(400, `${field} must be a positive integer`);
  }
  const parsed = Number(text);
  if (!Number.isSafeInteger(parsed) || parsed < 1) {
    throw new AppError(400, `${field} must be a positive integer`);
  }
  if (max !== undefined && parsed > max) {
    throw new AppError(400, `${field} must not exceed ${max}`);
  }
  return parsed;
};

const normalizeListQuery = (query: unknown): OperatorListQuery => {
  if (!isRecord(query)) {
    throw new AppError(400, "Invalid query parameters");
  }
  rejectUnsupportedFields(query, LIST_QUERY_FIELDS, "query");

  const page = parsePositiveInteger(query.page, "page") ?? DEFAULT_PAGE;
  const limit =
    parsePositiveInteger(query.limit, "limit", MAX_LIST_LIMIT) ?? DEFAULT_LIMIT;

  let search: string | undefined;
  if (Object.hasOwn(query, "search")) {
    if (typeof query.search !== "string") {
      throw new AppError(400, "search must be a string");
    }
    const trimmed = query.search.trim();
    search = trimmed ? trimmed : undefined;
  }

  let status: OperatorStatus | undefined;
  if (Object.hasOwn(query, "status")) {
    if (
      query.status !== "active" &&
      query.status !== "banned" &&
      query.status !== "deactivating" &&
      query.status !== "inactive"
    ) {
      throw new AppError(
        400,
        "status must be active, banned, deactivating, or inactive",
      );
    }
    status = query.status;
  }

  return { page, limit, ...(search ? { search } : {}), ...(status ? { status } : {}) };
};

const fetchAllOperators = async (
  auth: OperatorAuthGateway,
  headers: Headers,
): Promise<OperatorUserRecord[]> => {
  const users: OperatorUserRecord[] = [];
  let offset = 0;
  let total: number | null = null;

  for (let iteration = 0; iteration < MAX_LIST_FETCH_ITERATIONS; iteration += 1) {
    const page = await auth.listUsers(headers, {
      limit: LIST_FETCH_PAGE_SIZE,
      offset,
    });

    if (!Number.isSafeInteger(page.total) || page.total < 0) {
      throw new Error("Invalid operator total from auth provider");
    }
    if (!Array.isArray(page.users)) {
      throw new Error("Invalid operator list from auth provider");
    }

    total = page.total;
    users.push(...page.users);

    if (page.users.length === 0) {
      if (offset < total) {
        throw new Error("Incomplete operator list from auth provider");
      }
      break;
    }

    offset += page.users.length;
    if (offset >= total) {
      break;
    }
  }

  if (total === null || offset < total) {
    throw new Error("Operator listing did not complete");
  }

  return users;
};

const compareNewestFirst = (
  first: OperatorUserRecord,
  second: OperatorUserRecord,
): number => {
  const firstTime = first.createdAt ? Date.parse(first.createdAt) : Number.NaN;
  const secondTime = second.createdAt ? Date.parse(second.createdAt) : Number.NaN;
  const firstValue = Number.isNaN(firstTime) ? 0 : firstTime;
  const secondValue = Number.isNaN(secondTime) ? 0 : secondTime;
  return secondValue - firstValue;
};

const matchesSearch = (user: OperatorUserRecord, search: string): boolean => {
  const term = search.toLowerCase();
  return [user.name, user.email, user.phoneNumber ?? ""].some((value) =>
    value.toLowerCase().includes(term),
  );
};

export interface OperatorServiceDependencies {
  auth: OperatorAuthGateway;
  getLifecycleStatuses?: (
    operatorIds: string[],
  ) => Promise<Map<string, OperatorLifecycleStatus>>;
  unassignRequests?: (input: {
    operatorId: string;
    changedBy: string;
    now: Date;
    session?: ClientSession;
  }) => Promise<number>;
  countEligibleAssignedRequests?: (
    operatorId: string,
    session?: ClientSession,
  ) => Promise<number>;
  withLocks?: <T>(
    operatorIds: string[],
    operation: (context: OperatorLockContext) => Promise<T>,
    statuses: OperatorLifecycleStatus[],
  ) => Promise<T>;
}

export const createOperatorService = (
  dependencies: OperatorServiceDependencies,
) => {
  const { auth } = dependencies;
  const requestRepository = createCollectionRequestRepository();
  const unassignRequests =
    dependencies.unassignRequests ??
    requestRepository.unassignRequests;
  const countEligibleAssignedRequests =
    dependencies.countEligibleAssignedRequests ??
    requestRepository.countEligibleAssignedRequests;
  const withLocks = dependencies.withLocks ?? withOperatorLocks;
  const getLifecycleStatuses =
    dependencies.getLifecycleStatuses ??
    (async (operatorIds: string[]) => {
      if (operatorIds.length === 0) return new Map();
      const records = await OperatorLifecycleModel.find({
        _id: { $in: operatorIds },
      })
        .select("_id status")
        .lean()
        .exec();
      return new Map(
        records.map((record) => [
          String(record._id),
          record.status as OperatorLifecycleStatus,
        ]),
      );
    });

  const resolveLifecycleStatuses = async (
    operatorIds: string[],
  ): Promise<Map<string, OperatorLifecycleStatus>> => {
    try {
      return await getLifecycleStatuses(operatorIds);
    } catch {
      throw new AppError(
        503,
        "Operator lifecycle status is temporarily unavailable",
      );
    }
  };

  const createOperator = async (
    headers: Headers,
    input: unknown,
  ): Promise<SafeOperator> => {
    await requireAdmin(auth, headers);

    const body = assertRecord(input, "Operator details are required");
    rejectUnsupportedFields(body, CREATE_FIELDS, "operator");
    const name = normalizeName(body.name);
    const email = normalizeEmail(body.email);
    const phoneNumber = normalizePhoneNumber(body.phoneNumber);
    const password = normalizePassword(body.password);

    let created: OperatorUserRecord;
    try {
      created = await auth.createUser(headers, {
        name,
        email,
        phoneNumber,
        password,
      });
    } catch (error) {
      throw mapAuthError(error, {
        fallback: "Failed to create operator",
        duplicate:
          "An account with this email already exists; use the conversion endpoint for existing Customers.",
        badRequest: "Invalid operator details",
      });
    }

    return toSafeOperator(created);
  };

  const convertCustomer = async (
    headers: Headers,
    input: unknown,
  ): Promise<SafeOperator> => {
    await requireAdmin(auth, headers);

    const body = assertRecord(input, "Conversion details are required");
    rejectUnsupportedFields(body, CONVERT_FIELDS, "conversion");
    const userId = normalizeUserId(body.userId);
    const name = normalizeName(body.name);
    const phoneNumber = normalizePhoneNumber(body.phoneNumber);
    const password = normalizePassword(body.password);

    let target: OperatorUserRecord | null;
    try {
      target = await auth.getUser(headers, userId);
    } catch (error) {
      throw mapAuthError(error, {
        fallback: "Failed to retrieve Customer",
        notFound: "Customer not found",
      });
    }

    if (!target) {
      throw new AppError(404, "Customer not found");
    }
    if (target.role === "operator") {
      throw new AppError(409, "User is already an Operator");
    }
    if (target.role === "admin") {
      throw new AppError(409, "Admin accounts cannot be converted to an Operator");
    }
    if (target.role !== "customer") {
      throw new AppError(409, "Only Customer accounts can be converted to an Operator");
    }

    let profileUpdated = false;
    let roleUpdated = false;

    const rollback = async (): Promise<boolean> => {
      let completed = true;

      if (roleUpdated) {
        try {
          await auth.setRole(headers, userId, "customer");
          roleUpdated = false;
        } catch {
          completed = false;
        }
      }

      if (profileUpdated) {
        try {
          await auth.updateProfile(headers, userId, {
            name: target.name,
            phoneNumber: target.phoneNumber,
          });
          profileUpdated = false;
        } catch {
          completed = false;
        }
      }

      return completed;
    };

    const failConversion = async (
      error: unknown,
      stepMessage: string,
      statusCode = 500,
    ): Promise<never> => {
      const rollbackCompleted = await rollback();
      if (!rollbackCompleted) {
        console.error("Operator conversion rollback did not complete", {
          userId,
          stepMessage,
        });
        throw new AppError(
          500,
          "Conversion did not complete and requires manual reconciliation.",
        );
      }

      const mapped = mapAuthError(error, { fallback: stepMessage });
      if (mapped.statusCode === 401) {
        throw new AppError(401, "Authentication required");
      }
      if (mapped.statusCode === 403) {
        throw new AppError(403, "Insufficient permissions");
      }
      throw new AppError(statusCode, `Conversion did not complete: ${stepMessage}`);
    };

    try {
      await auth.updateProfile(headers, userId, { name, phoneNumber });
      profileUpdated = true;
    } catch (error) {
      await failConversion(error, "failed to update the Customer profile");
    }

    try {
      await auth.setPassword(headers, userId, password);
    } catch (error) {
      await failConversion(error, "failed to set the Operator password");
    }

    try {
      await auth.setRole(headers, userId, "operator");
      roleUpdated = true;
    } catch (error) {
      await failConversion(error, "failed to change the account role");
    }

    try {
      await auth.revokeSessions(headers, userId);
    } catch (error) {
      await failConversion(
        error,
        "existing sessions could not be revoked",
        500,
      );
    }

    let converted: OperatorUserRecord = {
      ...target,
      name,
      phoneNumber,
      role: "operator",
    };

    try {
      const refreshed = await auth.getUser(headers, userId);
      if (refreshed && refreshed.role === "operator") {
        converted = refreshed;
      }
    } catch {
      // Conversion and session revocation already succeeded; the known
      // converted record is safe to return if the read-back fails.
    }

    return toSafeOperator(converted);
  };

  const listOperators = async (
    headers: Headers,
    query: unknown,
  ): Promise<OperatorListResult> => {
    await requireAdmin(auth, headers);

    const parsedQuery = normalizeListQuery(query);

    let allUsers: OperatorUserRecord[];
    try {
      allUsers = await fetchAllOperators(auth, headers);
    } catch (error) {
      if (error instanceof AppError) {
        throw error;
      }
      throw mapAuthError(error, {
        fallback: "Failed to retrieve operators",
      });
    }

    const operatorUsers = allUsers.filter((user) => user.role === "operator");
    const lifecycleStatuses = await resolveLifecycleStatuses(
      operatorUsers.map((user) => user.id),
    );
    const filtered = operatorUsers
      .filter((user) => user.role === "operator")
      .filter(
        (user) =>
          !parsedQuery.status ||
          getOperatorStatus(user, lifecycleStatuses.get(user.id)) ===
            parsedQuery.status,
      )
      .filter(
        (user) =>
          !parsedQuery.search || matchesSearch(user, parsedQuery.search),
      )
      .sort(compareNewestFirst);

    const total = filtered.length;
    const totalPages = total === 0 ? 0 : Math.ceil(total / parsedQuery.limit);
    const start = (parsedQuery.page - 1) * parsedQuery.limit;
    const pageUsers = filtered.slice(start, start + parsedQuery.limit);

    const pagination: OperatorPagination = {
      page: parsedQuery.page,
      limit: parsedQuery.limit,
      total,
      totalPages,
    };

    return {
      operators: pageUsers.map((user) =>
        toSafeOperator(user, lifecycleStatuses.get(user.id)),
      ),
      pagination,
    };
  };

  const getOperator = async (
    headers: Headers,
    operatorId: unknown,
  ): Promise<SafeOperator> => {
    await requireAdmin(auth, headers);

    const id = normalizeUserId(operatorId, "operatorId");

    let user: OperatorUserRecord | null;
    try {
      user = await auth.getUser(headers, id);
    } catch (error) {
      throw mapAuthError(error, {
        fallback: "Failed to retrieve operator",
        notFound: "Operator not found",
      });
    }

    if (!user || user.role !== "operator") {
      throw new AppError(404, "Operator not found");
    }

    const lifecycleStatuses = await resolveLifecycleStatuses([id]);
    return toSafeOperator(user, lifecycleStatuses.get(id));
  };

  const updateOperator = async (
    headers: Headers,
    operatorId: unknown,
    input: unknown,
  ): Promise<SafeOperator> => {
    await requireAdmin(auth, headers);

    const id = normalizeUserId(operatorId, "operatorId");
    const body = assertRecord(input, "Operator update details are required");
    rejectUnsupportedFields(body, UPDATE_FIELDS, "operator");

    const update: OperatorProfileUpdate = {};
    if (Object.hasOwn(body, "name")) {
      update.name = normalizeName(body.name);
    }
    if (Object.hasOwn(body, "phoneNumber")) {
      update.phoneNumber = normalizePhoneNumber(body.phoneNumber);
    }
    if (Object.keys(update).length === 0) {
      throw new AppError(
        400,
        "At least one of name or phoneNumber is required",
      );
    }

    let target: OperatorUserRecord | null;
    try {
      target = await auth.getUser(headers, id);
    } catch (error) {
      throw mapAuthError(error, {
        fallback: "Failed to update operator",
        notFound: "Operator not found",
      });
    }

    if (!target || target.role !== "operator") {
      throw new AppError(404, "Operator not found");
    }

    let updated: OperatorUserRecord;
    try {
      updated = await auth.updateProfile(headers, id, update);
    } catch (error) {
      throw mapAuthError(error, {
        fallback: "Failed to update operator",
        notFound: "Operator not found",
      });
    }

    return toSafeOperator(updated);
  };

  const deactivateOperator = async (
    headers: Headers,
    operatorIdValue: unknown,
  ): Promise<SafeOperator> => {
    const admin = await requireAdmin(auth, headers);
    const operatorId = normalizeUserId(operatorIdValue, "operatorId");
    let user: OperatorUserRecord | null;
    try {
      user = await auth.getUser(headers, operatorId);
    } catch (error) {
      throw mapAuthError(error, {
        fallback: "Failed to retrieve operator",
        notFound: "Operator not found",
      });
    }
    if (!user || user.role !== "operator") {
      throw new AppError(404, "Operator not found");
    }

    return withLocks(
      [operatorId],
      async (lock) => {
        const { setStatus } = lock;
        await setStatus("DEACTIVATING");
        try {
          await lock.runFenced(async (session) => {
            await unassignRequests({
              operatorId,
              changedBy: admin.id,
              now: new Date(),
              session,
            });
            const remaining = await countEligibleAssignedRequests(
              operatorId,
              session,
            );
            if (remaining !== 0) {
              throw new Error("Requests remain assigned to Operator");
            }
          });
        } catch (error) {
          if (error instanceof AppError) throw error;
          throw new AppError(
            503,
            "Operator deactivation is pending because request unassignment failed; retry deactivation to reconcile.",
          );
        }

        await lock.assertOwned();
        let deactivated = user;
        if (user.banned !== true) {
          try {
            deactivated = await auth.setBanned(
              headers,
              operatorId,
              true,
              "Operator deactivated",
            );
          } catch {
            throw new AppError(
              503,
              "Requests were unassigned, but Operator deactivation failed; retry deactivation to reconcile.",
            );
          }
        }
        await setStatus("DEACTIVATED");
        return toSafeOperator(deactivated);
      },
      ["ACTIVE", "DEACTIVATING", "DEACTIVATED"],
    );
  };

  return {
    createOperator,
    convertCustomer,
    listOperators,
    getOperator,
    updateOperator,
    deactivateOperator,
  };
};

