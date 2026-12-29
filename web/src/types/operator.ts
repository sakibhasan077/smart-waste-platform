export type OperatorStatus = "active" | "banned";

export interface Operator {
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

export interface OperatorPagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface OperatorListResult {
  operators: Operator[];
  pagination: OperatorPagination;
}

export interface OperatorListParams {
  page?: number;
  limit?: number;
  search?: string;
  status?: OperatorStatus;
}

export interface CreateOperatorPayload {
  name: string;
  email: string;
  phoneNumber: string;
  password: string;
}

export interface ConvertCustomerPayload {
  userId: string;
  name: string;
  phoneNumber: string;
  password: string;
}

export interface UpdateOperatorPayload {
  name: string;
  phoneNumber: string;
}

export type OperatorApiResponse<T> =
  | {
      success: true;
      message: string;
      data: T;
    }
  | {
      success: false;
      message: string;
    };

export type OperatorMutationResult =
  | {
      success: true;
      message: string;
      data: Operator;
    }
  | {
      success: false;
      message: string;
    };
