import type { OperatorStatus } from "@/types/operator";

export const DEFAULT_OPERATOR_PAGE_LIMIT = 10;
export const OPERATOR_PAGE_LIMIT_OPTIONS = [10, 20, 50] as const;

export interface OperatorListHrefParams {
  page?: number;
  limit?: number;
  search?: string;
  status?: OperatorStatus | "";
}

export function buildOperatorsHref(
  params: OperatorListHrefParams = {},
): string {
  const query = new URLSearchParams();
  const search = params.search?.trim();

  if (search) {
    query.set("search", search);
  }
  if (params.status === "active" || params.status === "banned") {
    query.set("status", params.status);
  }
  if (
    params.limit !== undefined &&
    params.limit !== DEFAULT_OPERATOR_PAGE_LIMIT
  ) {
    query.set("limit", String(params.limit));
  }
  if (params.page !== undefined && params.page > 1) {
    query.set("page", String(params.page));
  }

  const queryString = query.toString();
  return queryString
    ? `/admin/operators?${queryString}`
    : "/admin/operators";
}
