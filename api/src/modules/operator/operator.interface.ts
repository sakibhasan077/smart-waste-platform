export type OperatorStatus =
  | "active"
  | "banned"
  | "deactivating"
  | "inactive";

export interface OperatorUserRecord {
  id: string;
  name: string;
  email: string;
  phoneNumber: string | null;
  role?: string;
  banned?: boolean;
  createdAt: string | null;
  updatedAt: string | null;
}

export interface OperatorSessionUser {
  id: string;
  role?: string;
  banned?: boolean;
}

export interface SafeOperator {
  id: string;
  name: string;
  email: string;
  phoneNumber: string | null;
  role: "operator";
  status: OperatorStatus;
  isActive: boolean;
  createdAt: string | null;
  updatedAt: string | null;
}

export interface CreateOperatorInput {
  name: string;
  email: string;
  phoneNumber: string;
  password: string;
}

export interface ConvertCustomerInput {
  userId: string;
  name: string;
  phoneNumber: string;
  password: string;
}

export interface UpdateOperatorInput {
  name?: string;
  phoneNumber?: string;
}

export interface OperatorProfileUpdate {
  name?: string;
  phoneNumber?: string | null;
}

export interface OperatorListQuery {
  page: number;
  limit: number;
  search?: string;
  status?: OperatorStatus;
}

export interface OperatorPagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface OperatorListResult {
  operators: SafeOperator[];
  pagination: OperatorPagination;
}

export interface OperatorListUsersQuery {
  limit: number;
  offset: number;
}

export interface OperatorListUsersResult {
  users: OperatorUserRecord[];
  total: number;
}

export interface OperatorAuthGateway {
  getSession: (headers: Headers) => Promise<OperatorSessionUser | null>;
  createUser: (
    headers: Headers,
    input: CreateOperatorInput,
  ) => Promise<OperatorUserRecord>;
  getUser: (
    headers: Headers,
    userId: string,
  ) => Promise<OperatorUserRecord | null>;
  listUsers: (
    headers: Headers,
    query: OperatorListUsersQuery,
  ) => Promise<OperatorListUsersResult>;
  updateProfile: (
    headers: Headers,
    userId: string,
    data: OperatorProfileUpdate,
  ) => Promise<OperatorUserRecord>;
  setRole: (
    headers: Headers,
    userId: string,
    role: "operator" | "customer",
  ) => Promise<OperatorUserRecord>;
  setPassword: (
    headers: Headers,
    userId: string,
    newPassword: string,
  ) => Promise<void>;
  revokeSessions: (headers: Headers, userId: string) => Promise<void>;
  setBanned: (
    headers: Headers,
    userId: string,
    banned: boolean,
    reason?: string,
  ) => Promise<OperatorUserRecord>;
}

export interface OperatorBetterAuthApi {
  getSession: (options: {
    headers: Headers;
    query?: { disableCookieCache?: boolean };
  }) => Promise<unknown>;
  createUser: (options: {
    headers: Headers;
    body: {
      name: string;
      email: string;
      password: string;
      role: "operator";
      data: { phoneNumber: string; banned: false };
    };
  }) => Promise<unknown>;
  getUser: (options: {
    headers: Headers;
    query: { id: string };
  }) => Promise<unknown>;
  listUsers: (options: {
    headers: Headers;
    query: {
      limit: number;
      offset: number;
      sortBy: string;
      sortDirection: "desc";
      filterField: string;
      filterValue: string;
      filterOperator: "eq";
    };
  }) => Promise<unknown>;
  adminUpdateUser: (options: {
    headers: Headers;
    body: { userId: string; data: OperatorProfileUpdate };
  }) => Promise<unknown>;
  setRole: (options: {
    headers: Headers;
    body: { userId: string; role: "operator" | "customer" };
  }) => Promise<unknown>;
  setUserPassword: (options: {
    headers: Headers;
    body: { userId: string; newPassword: string };
  }) => Promise<unknown>;
  revokeUserSessions: (options: {
    headers: Headers;
    body: { userId: string };
  }) => Promise<unknown>;
  banUser: (options: {
    headers: Headers;
    body: { userId: string; banReason: string };
  }) => Promise<unknown>;
  unbanUser: (options: {
    headers: Headers;
    body: { userId: string };
  }) => Promise<unknown>;
}
