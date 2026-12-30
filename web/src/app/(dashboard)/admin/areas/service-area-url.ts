import type { ServiceAreaStatus } from "@/types/service-area";

export const DEFAULT_SERVICE_AREA_PAGE_LIMIT = 10;
export const SERVICE_AREA_PAGE_LIMIT_OPTIONS = [10, 20, 50, 100] as const;

export interface ServiceAreaListHrefParams {
  page?: number;
  limit?: number;
  search?: string;
  status?: ServiceAreaStatus | "";
}

export function buildServiceAreasHref(
  params: ServiceAreaListHrefParams = {},
): string {
  const query = new URLSearchParams();
  const search = params.search?.trim();

  if (search) {
    query.set("search", search);
  }
  if (params.status === "active" || params.status === "inactive") {
    query.set("status", params.status);
  }
  if (
    params.limit !== undefined &&
    params.limit !== DEFAULT_SERVICE_AREA_PAGE_LIMIT
  ) {
    query.set("limit", String(params.limit));
  }
  if (params.page !== undefined && params.page > 1) {
    query.set("page", String(params.page));
  }

  const queryString = query.toString();
  return queryString
    ? `/admin/areas?${queryString}`
    : "/admin/areas";
}
