import Link from "next/link";
import { redirect } from "next/navigation";
import { MapPin } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import {
  getAdminServiceAreas,
  ServiceAreaApiError,
} from "@/lib/services/service-area-service";
import type {
  ServiceAreaListParams,
  ServiceAreaListResult,
  ServiceAreaStatus,
} from "@/types/service-area";
import { ServiceAreaCreateDialog } from "./service-area-create-dialog";
import { ServiceAreaEditDialog } from "./service-area-edit-dialog";
import { ServiceAreaFilters } from "./service-area-filters";
import { ServiceAreaPagination } from "./service-area-pagination";
import { ServiceAreaStatusBadge } from "./service-area-status-badge";
import { formatServiceAreaDate } from "./service-area-format";
import {
  DEFAULT_SERVICE_AREA_PAGE_LIMIT,
  SERVICE_AREA_PAGE_LIMIT_OPTIONS,
  buildServiceAreasHref,
} from "./service-area-url";

type SearchParamsRecord = {
  [key: string]: string | string[] | undefined;
};

const readSingleValue = (
  value: string | string[] | undefined,
): string | undefined => (Array.isArray(value) ? value[0] : value);

const parsePage = (value: string | undefined): number => {
  if (!value) {
    return 1;
  }

  const trimmed = value.trim();
  if (!/^\d+$/.test(trimmed)) {
    return 1;
  }

  const parsed = Number(trimmed);
  return Number.isSafeInteger(parsed) && parsed >= 1 ? parsed : 1;
};

const parseLimit = (value: string | undefined): number => {
  if (!value) {
    return DEFAULT_SERVICE_AREA_PAGE_LIMIT;
  }

  const trimmed = value.trim();
  if (!/^\d+$/.test(trimmed)) {
    return DEFAULT_SERVICE_AREA_PAGE_LIMIT;
  }

  const parsed = Number(trimmed);
  return SERVICE_AREA_PAGE_LIMIT_OPTIONS.some((option) => option === parsed)
    ? parsed
    : DEFAULT_SERVICE_AREA_PAGE_LIMIT;
};

const loadServiceAreas = async (
  params: ServiceAreaListParams,
): Promise<ServiceAreaListResult> => {
  try {
    return await getAdminServiceAreas(params);
  } catch (error) {
    if (error instanceof ServiceAreaApiError) {
      if (error.status === 401) {
        redirect("/unauthorized");
      }
      if (error.status === 403) {
        redirect("/forbidden");
      }
    }
    throw error;
  }
};

export default async function ServiceAreasPage({
  searchParams,
}: {
  searchParams: Promise<SearchParamsRecord>;
}) {
  const resolvedSearchParams = await searchParams;
  const page = parsePage(readSingleValue(resolvedSearchParams.page));
  const limit = parseLimit(readSingleValue(resolvedSearchParams.limit));
  const search = readSingleValue(resolvedSearchParams.search)?.trim() ?? "";
  const rawStatus = readSingleValue(resolvedSearchParams.status)?.trim();
  const status: ServiceAreaStatus | "" =
    rawStatus === "active" || rawStatus === "inactive" ? rawStatus : "";

  const result = await loadServiceAreas({
    page,
    limit,
    ...(search ? { search } : {}),
    ...(status ? { isActive: status === "active" } : {}),
  });

  const { serviceAreas, pagination } = result;

  if (pagination.totalPages === 0 && page > 1) {
    redirect(buildServiceAreasHref({ limit, search, status }));
  }
  if (pagination.totalPages > 0 && page > pagination.totalPages) {
    redirect(
      buildServiceAreasHref({
        page: pagination.totalPages,
        limit,
        search,
        status,
      }),
    );
  }

  const total = pagination.total;
  const hasFilters = Boolean(search || status);

  return (
    <section className="space-y-6">
      <header className="flex flex-col gap-4 border-b border-border/70 pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold tracking-[0.16em] text-secondary uppercase">
            Service coverage
          </p>
          <h1 className="mt-2 font-heading text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            Collection Areas
          </h1>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            Manage the areas where collection requests can be scheduled. Active
            areas are available for new requests, while inactive areas remain
            listed for reference.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <p className="inline-flex w-fit items-center gap-2 rounded-full border border-border bg-card px-3.5 py-2 text-sm text-muted-foreground">
            <span className="font-semibold text-foreground tabular-nums">
              {total}
            </span>
            {total === 1 ? "collection area" : "collection areas"}
          </p>
          <ServiceAreaCreateDialog />
        </div>
      </header>

      <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm shadow-foreground/5">
        <div className="flex flex-col gap-1 border-b border-border/70 px-5 py-4 sm:px-6">
          <h2 className="font-heading text-base font-semibold text-foreground">
            Area directory
          </h2>
          <p className="text-sm text-muted-foreground">
            Active and inactive collection areas are listed newest first. Search
            by area name or city/district.
          </p>
        </div>

        <div className="border-b border-border/70 px-5 py-4 sm:px-6">
          <ServiceAreaFilters
            key={`${search}|${status}|${limit}`}
            search={search}
            status={status}
            limit={limit}
          />
        </div>

        {serviceAreas.length === 0 ? (
          <div className="flex min-h-64 flex-col items-center justify-center px-6 py-12 text-center">
            <span
              aria-hidden="true"
              className="flex size-12 items-center justify-center rounded-2xl bg-primary/8 text-primary"
            >
              <MapPin className="size-5" />
            </span>
            <h3 className="mt-4 font-heading text-base font-semibold text-foreground">
              {hasFilters
                ? "No collection areas match your filters"
                : "No collection areas yet"}
            </h3>
            <p className="mt-1 max-w-md text-sm leading-6 text-muted-foreground">
              {hasFilters
                ? "Try a different search term or status, or clear the filters to see all collection areas."
                : "Add a collection area to make it available for new collection requests."}
            </p>
            {hasFilters ? (
              <Link
                href="/admin/areas"
                className={buttonVariants({
                  variant: "outline",
                  className: "mt-5 h-10 px-4",
                })}
              >
                Clear filters
              </Link>
            ) : null}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[980px] border-collapse text-left">
              <caption className="sr-only">
                Collection areas with area name, city or district, description,
                status, creation date, and actions
              </caption>
              <thead className="bg-muted/40">
                <tr className="border-b border-border/70">
                  <th
                    scope="col"
                    className="px-5 py-3 text-xs font-semibold tracking-wide text-muted-foreground uppercase sm:px-6"
                  >
                    Area
                  </th>
                  <th
                    scope="col"
                    className="px-5 py-3 text-xs font-semibold tracking-wide text-muted-foreground uppercase"
                  >
                    City / district
                  </th>
                  <th
                    scope="col"
                    className="px-5 py-3 text-xs font-semibold tracking-wide text-muted-foreground uppercase"
                  >
                    Description
                  </th>
                  <th
                    scope="col"
                    className="px-5 py-3 text-xs font-semibold tracking-wide text-muted-foreground uppercase"
                  >
                    Status
                  </th>
                  <th
                    scope="col"
                    className="px-5 py-3 text-xs font-semibold tracking-wide text-muted-foreground uppercase"
                  >
                    Created
                  </th>
                  <th
                    scope="col"
                    className="px-5 py-3 text-right text-xs font-semibold tracking-wide text-muted-foreground uppercase sm:px-6"
                  >
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/70">
                {serviceAreas.map((area) => {
                  const createdDate = formatServiceAreaDate(area.createdAt);
                  const hasCreatedDate =
                    Boolean(area.createdAt) && createdDate !== "—";

                  return (
                    <tr
                      key={area._id}
                      className="align-middle transition-colors hover:bg-muted/25"
                    >
                      <td className="px-5 py-4 sm:px-6">
                        <div className="flex min-w-44 items-center gap-3">
                          <span
                            aria-hidden="true"
                            className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary"
                          >
                            <MapPin className="size-4" />
                          </span>
                          <span className="font-semibold text-foreground">
                            {area.name}
                          </span>
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-5 py-4 text-sm text-foreground">
                        {area.cityOrDistrict}
                      </td>
                      <td className="max-w-md px-5 py-4 text-sm leading-6 text-muted-foreground">
                        {area.description}
                      </td>
                      <td className="px-5 py-4">
                        <ServiceAreaStatusBadge isActive={area.isActive} />
                      </td>
                      <td className="whitespace-nowrap px-5 py-4 text-sm text-muted-foreground">
                        {hasCreatedDate && area.createdAt ? (
                          <time dateTime={area.createdAt}>{createdDate}</time>
                        ) : (
                          "—"
                        )}
                      </td>
                      <td className="whitespace-nowrap px-5 py-4 text-right sm:px-6">
                        <div className="flex items-center justify-end gap-2">
                          <ServiceAreaEditDialog area={area} />
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        <ServiceAreaPagination
          pagination={pagination}
          search={search}
          status={status}
          limit={limit}
        />
      </div>
    </section>
  );
}
