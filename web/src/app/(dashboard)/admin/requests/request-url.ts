import type {
  PaymentStatus,
  RequestStatus,
} from "@/types/collection-request";

export const DEFAULT_REQUEST_PAGE_LIMIT = 10;
export const REQUEST_PAGE_LIMIT_OPTIONS = [10, 20, 50, 100] as const;

export interface RequestListHrefParams {
  page?: number;
  limit?: number;
  search?: string;
  requestStatus?: RequestStatus | "";
  paymentStatus?: PaymentStatus | "";
}

export function buildRequestsQueryString(
  params: RequestListHrefParams = {},
): string {
  const query = new URLSearchParams();
  const search = params.search?.trim();

  if (search) {
    query.set("search", search);
  }
  if (params.requestStatus) {
    query.set("requestStatus", params.requestStatus);
  }
  if (params.paymentStatus) {
    query.set("paymentStatus", params.paymentStatus);
  }
  if (
    params.limit !== undefined &&
    params.limit !== DEFAULT_REQUEST_PAGE_LIMIT
  ) {
    query.set("limit", String(params.limit));
  }
  if (params.page !== undefined && params.page > 1) {
    query.set("page", String(params.page));
  }

  return query.toString();
}

export function buildRequestsHref(
  params: RequestListHrefParams = {},
): string {
  const queryString = buildRequestsQueryString(params);
  return queryString
    ? `/admin/requests?${queryString}`
    : "/admin/requests";
}
