import type {
  CreateOperatorInput,
  OperatorAuthGateway,
  OperatorBetterAuthApi,
  OperatorProfileUpdate,
  OperatorSessionUser,
  OperatorUserRecord,
} from "./operator.interface.js";

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const toTimestamp = (value: unknown): string | null => {
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value.toISOString();
  }
  if (typeof value === "string") {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? null : date.toISOString();
  }
  return null;
};

const parseUserRecord = (value: unknown): OperatorUserRecord => {
  if (!isRecord(value)) {
    throw new Error("Invalid Better Auth user response");
  }

  const { id, name, email } = value;
  if (
    typeof id !== "string" ||
    !id ||
    typeof name !== "string" ||
    typeof email !== "string"
  ) {
    throw new Error("Invalid Better Auth user response");
  }

  return {
    id,
    name,
    email,
    phoneNumber: typeof value.phoneNumber === "string" ? value.phoneNumber : null,
    role: typeof value.role === "string" ? value.role : undefined,
    banned: typeof value.banned === "boolean" ? value.banned : undefined,
    createdAt: toTimestamp(value.createdAt),
    updatedAt: toTimestamp(value.updatedAt),
  };
};

const parseSession = (value: unknown): OperatorSessionUser | null => {
  if (value === null || value === undefined) {
    return null;
  }
  if (!isRecord(value) || !isRecord(value.user)) {
    throw new Error("Invalid Better Auth session response");
  }

  const { id, role, banned } = value.user;
  if (typeof id !== "string" || !id) {
    throw new Error("Invalid Better Auth session response");
  }

  return {
    id,
    role: typeof role === "string" ? role : undefined,
    banned: typeof banned === "boolean" ? banned : undefined,
  };
};

export const getBetterAuthErrorInfo = (
  error: unknown,
): { statusCode?: number; code?: string; message?: string } => {
  if (!isRecord(error)) {
    return {};
  }

  const body = isRecord(error.body) ? error.body : undefined;
  const statusCode =
    typeof error.statusCode === "number" ? error.statusCode : undefined;
  const code =
    typeof body?.code === "string"
      ? body.code
      : typeof error.code === "string"
        ? error.code
        : typeof error.code === "number"
          ? String(error.code)
          : undefined;
  const message =
    typeof error.message === "string"
      ? error.message
      : typeof body?.message === "string"
        ? body.message
        : undefined;

  return { statusCode, code, message };
};

export const createOperatorAuthGateway = (
  api: OperatorBetterAuthApi,
): OperatorAuthGateway => {
  return {
    getSession: async (headers) => {
      const result = await api.getSession({
        headers,
        query: { disableCookieCache: true },
      });
      return parseSession(result);
    },

    createUser: async (headers: Headers, input: CreateOperatorInput) => {
      const result = await api.createUser({
        headers,
        body: {
          name: input.name,
          email: input.email,
          password: input.password,
          role: "operator",
          data: { phoneNumber: input.phoneNumber, banned: false },
        },
      });
      if (!isRecord(result)) {
        throw new Error("Invalid Better Auth create user response");
      }
      return parseUserRecord(result.user);
    },

    getUser: async (headers, userId) => {
      try {
        const result = await api.getUser({
          headers,
          query: { id: userId },
        });
        return parseUserRecord(result);
      } catch (error) {
        if (getBetterAuthErrorInfo(error).statusCode === 404) {
          return null;
        }
        throw error;
      }
    },

    listUsers: async (headers, query) => {
      const result = await api.listUsers({
        headers,
        query: {
          limit: query.limit,
          offset: query.offset,
          sortBy: "createdAt",
          sortDirection: "desc",
          filterField: "role",
          filterValue: "operator",
          filterOperator: "eq",
        },
      });

      if (!isRecord(result)) {
        throw new Error("Invalid Better Auth list users response");
      }

      // Better Auth's listUsers catches adapter failures and returns
      // `{ users: [], total: 0 }` without the limit metadata. Treat that shape
      // as a failure instead of silently reporting an empty Operator list.
      if (
        !Array.isArray(result.users) ||
        typeof result.total !== "number" ||
        typeof result.limit !== "number"
      ) {
        throw new Error("Better Auth list users failed");
      }

      return {
        users: result.users.map(parseUserRecord),
        total: result.total,
      };
    },

    updateProfile: async (
      headers: Headers,
      userId: string,
      data: OperatorProfileUpdate,
    ) => {
      const result = await api.adminUpdateUser({
        headers,
        body: { userId, data },
      });
      return parseUserRecord(result);
    },

    setRole: async (headers, userId, role) => {
      const result = await api.setRole({
        headers,
        body: { userId, role },
      });
      if (!isRecord(result)) {
        throw new Error("Invalid Better Auth set role response");
      }
      return parseUserRecord(result.user);
    },

    setPassword: async (headers, userId, newPassword) => {
      const result = await api.setUserPassword({
        headers,
        body: { userId, newPassword },
      });
      if (!isRecord(result) || result.status !== true) {
        throw new Error("Better Auth password update failed");
      }
    },

    revokeSessions: async (headers, userId) => {
      const result = await api.revokeUserSessions({
        headers,
        body: { userId },
      });
      if (!isRecord(result) || result.success !== true) {
        throw new Error("Better Auth session revocation failed");
      }
    },

    setBanned: async (headers, userId, banned, reason = "Operator deactivated") => {
      const result = banned
        ? await api.banUser({
            headers,
            body: { userId, banReason: reason },
          })
        : await api.unbanUser({ headers, body: { userId } });
      if (!isRecord(result) || !isRecord(result.user)) {
        throw new Error("Better Auth operator status update failed");
      }
      const user = parseUserRecord(result.user);
      if (user.id !== userId || user.banned !== banned) {
        throw new Error("Better Auth operator status update was not confirmed");
      }
      return user;
    },
  };
};

