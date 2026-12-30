import Link from "next/link";
import { redirect } from "next/navigation";
import { ClipboardList, Eye } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import {
  CollectionRequestApiError,
  getAdminCollectionRequests,
} from "@/lib/services/collection-request-service";
import {
  PAYMENT_STATUSES,
  REQUEST_STATUSES,
  type CollectionRequestAdminListParams,
  type CollectionRequestAdminListResult,
  type PaymentStatus,
  type RequestStatus,
} from "@/types/collection-request";
import {
  PaymentStatusBadge,
  RequestStatusBadge,
} from "./request-status-badge";
import { RequestFilters } from "./request-filters";
import { RequestPagination } from "./request-pagination";
import {
  formatBdt,
  formatCreatedDate,
  formatPickupDate,
  getTimeSlotLabel,
} from "./request-format";
import {
  DEFAULT_REQUEST_PAGE_LIMIT,
  REQUEST_PAGE_LIMIT_OPTIONS,
  buildRequestsHref,
  buildRequestsQueryString,
} from "./request-url";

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
    return DEFAULT_REQUEST_PAGE_LIMIT;
  }

  const trimmed = value.trim();
  if (!/^\d+$/.test(trimmed)) {
    return DEFAULT_REQUEST_PAGE_LIMIT;
  }

  const parsed = Number(trimmed);
  return REQUEST_PAGE_LIMIT_OPTIONS.some((option) => option === parsed)
    ? parsed
    : DEFAULT_REQUEST_PAGE_LIMIT;
};

const loadCollectionRequests = async (
  params: CollectionRequestAdminListParams,
): Promise<CollectionRequestAdminListResult> => {
  try {
    return await getAdminCollectionRequests(params);
  } catch (error) {
    if (error instanceof CollectionRequestApiError) {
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

export default async function CollectionRequestsPage({
  searchParams,
}: {
  searchParams: Promise<SearchParamsRecord>;
}) {
  const resolvedSearchParams = await searchParams;
  const page = parsePage(readSingleValue(resolvedSearchParams.page));
  const limit = parseLimit(readSingleValue(resolvedSearchParams.limit));
  const search = readSingleValue(resolvedSearchParams.search)?.trim() ?? "";
  const rawRequestStatus = readSingleValue(
    resolvedSearchParams.requestStatus,
  )?.trim();
  const requestStatus: RequestStatus | "" =
    rawRequestStatus &&
    (REQUEST_STATUSES as readonly string[]).includes(rawRequestStatus)
      ? (rawRequestStatus as RequestStatus)
      : "";
  const rawPaymentStatus = readSingleValue(
    resolvedSearchParams.paymentStatus,
  )?.trim();
  const paymentStatus: PaymentStatus | "" =
    rawPaymentStatus &&
    (PAYMENT_STATUSES as readonly string[]).includes(rawPaymentStatus)
      ? (rawPaymentStatus as PaymentStatus)
      : "";

  const canonicalParams = {
    page,
    limit,
    search,
    requestStatus,
    paymentStatus,
  };
  const incomingQuery = new URLSearchParams();
  for (const [key, value] of Object.entries(resolvedSearchParams)) {
    if (Array.isArray(value)) {
      value.forEach((item) => incomingQuery.append(key, item));
    } else if (value !== undefined) {
      incomingQuery.append(key, value);
    }
  }
  if (incomingQuery.toString() !== buildRequestsQueryString(canonicalParams)) {
    redirect(buildRequestsHref(canonicalParams));
  }

  const result = await loadCollectionRequests({
    page,
    limit,
    ...(search ? { search } : {}),
    ...(requestStatus ? { requestStatus } : {}),
    ...(paymentStatus ? { paymentStatus } : {}),
  });

  const { requests, pagination } = result;

  if (pagination.totalPages === 0 && page > 1) {
    redirect(
      buildRequestsHref({ limit, search, requestStatus, paymentStatus }),
    );
  }
  if (pagination.totalPages > 0 && page > pagination.totalPages) {
    redirect(
      buildRequestsHref({
        page: pagination.totalPages,
        limit,
        search,
        requestStatus,
        paymentStatus,
      }),
    );
  }

  const total = pagination.total;
  const hasFilters = Boolean(search || requestStatus || paymentStatus);

  return (
    <section className="space-y-6">
      <header className="flex flex-col gap-4 border-b border-border/70 pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold tracking-[0.16em] text-secondary uppercase">
            Request management
          </p>
          <h1 className="mt-2 font-heading text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            Collection Requests
          </h1>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            Review all customer collection requests, search by request number or
            customer name, and filter by request and payment status.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <p className="inline-flex w-fit items-center gap-2 rounded-full border border-border bg-card px-3.5 py-2 text-sm text-muted-foreground">
            <span className="font-semibold text-foreground tabular-nums">
              {total}
            </span>
            {total === 1 ? "request" : "requests"}
          </p>
        </div>
      </header>

      <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm shadow-foreground/5">
        <div className="flex flex-col gap-1 border-b border-border/70 px-5 py-4 sm:px-6">
          <h2 className="font-heading text-base font-semibold text-foreground">
            Request directory
          </h2>
          <p className="text-sm text-muted-foreground">
            All customer collection requests are listed newest first. Search by
            request number or customer name.
          </p>
        </div>

        <div className="border-b border-border/70 px-5 py-4 sm:px-6">
          <RequestFilters
            search={search}
            requestStatus={requestStatus}
            paymentStatus={paymentStatus}
            limit={limit}
          />
        </div>

        {requests.length === 0 ? (
          <div className="flex min-h-64 flex-col items-center justify-center px-6 py-12 text-center">
            <span
              aria-hidden="true"
              className="flex size-12 items-center justify-center rounded-2xl bg-primary/8 text-primary"
            >
              <ClipboardList className="size-5" />
            </span>
            <h3 className="mt-4 font-heading text-base font-semibold text-foreground">
              {hasFilters
                ? "No collection requests match your filters"
                : "No collection requests yet"}
            </h3>
            <p className="mt-1 max-w-md text-sm leading-6 text-muted-foreground">
              {hasFilters
                ? "Try a different search term, request status, or payment status, or clear the filters to see all collection requests."
                : "Customer pickup requests will appear here after they are submitted."}
            </p>
            {hasFilters ? (
              <Link
                href="/admin/requests"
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
            <table className="w-full min-w-[1240px] border-collapse text-left">
              <caption className="sr-only">
                Collection requests with request number, customer name and
                email, collection area and city, preferred pickup date and
                time, request status, payment status, estimated fee, item
                count, creation date, and details link
              </caption>
              <thead className="bg-muted/40">
                <tr className="border-b border-border/70">
                  <th
                    scope="col"
                    className="px-5 py-3 text-xs font-semibold tracking-wide text-muted-foreground uppercase sm:px-6"
                  >
                    Request Number
                  </th>
                  <th
                    scope="col"
                    className="px-5 py-3 text-xs font-semibold tracking-wide text-muted-foreground uppercase"
                  >
                    Customer
                  </th>
                  <th
                    scope="col"
                    className="px-5 py-3 text-xs font-semibold tracking-wide text-muted-foreground uppercase"
                  >
                    Collection Area
                  </th>
                  <th
                    scope="col"
                    className="px-5 py-3 text-xs font-semibold tracking-wide text-muted-foreground uppercase"
                  >
                    Preferred Pickup
                  </th>
                  <th
                    scope="col"
                    className="px-5 py-3 text-xs font-semibold tracking-wide text-muted-foreground uppercase"
                  >
                    Request Status
                  </th>
                  <th
                    scope="col"
                    className="px-5 py-3 text-xs font-semibold tracking-wide text-muted-foreground uppercase"
                  >
                    Payment Status
                  </th>
                  <th
                    scope="col"
                    className="px-5 py-3 text-xs font-semibold tracking-wide text-muted-foreground uppercase"
                  >
                    Estimated Fee
                  </th>
                  <th
                    scope="col"
                    className="px-5 py-3 text-xs font-semibold tracking-wide text-muted-foreground uppercase"
                  >
                    Item Count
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
                {requests.map((request) => {
                  const createdDate = formatCreatedDate(request.createdAt);

                  return (
                    <tr
                      key={request._id}
                      className="align-middle transition-colors hover:bg-muted/25"
                    >
                      <td className="whitespace-nowrap px-5 py-4 sm:px-6">
                        <span className="font-heading text-sm font-bold tracking-tight text-foreground tabular-nums">
                          {request.requestNumber}
                        </span>
                      </td>
                      <td className="px-5 py-4">
                        <div className="min-w-52">
                          <p className="font-semibold text-foreground">
                            {request.customerSnapshot.name}
                          </p>
                          <a
                            href={`mailto:${request.customerSnapshot.email}`}
                            className="mt-0.5 block break-all text-xs text-muted-foreground underline-offset-4 hover:text-primary hover:underline"
                          >
                            {request.customerSnapshot.email}
                          </a>
                        </div>
                      </td>
                      <td className="px-5 py-4">
                        <div className="min-w-36">
                          <p className="font-medium text-foreground">
                            {request.serviceAreaSnapshot.name}
                          </p>
                          <p className="mt-0.5 text-xs text-muted-foreground">
                            {request.serviceAreaSnapshot.cityOrDistrict}
                          </p>
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-5 py-4 text-sm">
                        <p className="font-medium text-foreground">
                          {formatPickupDate(request.preferredPickupDate)}
                        </p>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          {getTimeSlotLabel(request.preferredTimeSlot)}
                        </p>
                      </td>
                      <td className="px-5 py-4">
                        <RequestStatusBadge status={request.requestStatus} />
                      </td>
                      <td className="px-5 py-4">
                        <PaymentStatusBadge status={request.paymentStatus} />
                      </td>
                      <td className="whitespace-nowrap px-5 py-4 text-sm font-medium text-foreground tabular-nums">
                        {formatBdt(request.estimatedFee)}
                      </td>
                      <td className="whitespace-nowrap px-5 py-4 text-sm text-muted-foreground tabular-nums">
                        {request.itemCount}
                      </td>
                      <td className="whitespace-nowrap px-5 py-4 text-sm text-muted-foreground">
                        {request.createdAt && createdDate !== "—" ? (
                          <time dateTime={request.createdAt}>
                            {createdDate}
                          </time>
                        ) : (
                          "—"
                        )}
                      </td>
                      <td className="whitespace-nowrap px-5 py-4 text-right sm:px-6">
                        <Link
                          href={`/admin/requests/${encodeURIComponent(request._id)}`}
                          aria-label={`View details for request ${request.requestNumber}`}
                          className={buttonVariants({
                            variant: "outline",
                            size: "sm",
                            className: "gap-2",
                          })}
                        >
                          <Eye aria-hidden="true" />
                          View details
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        <RequestPagination
          pagination={pagination}
          search={search}
          requestStatus={requestStatus}
          paymentStatus={paymentStatus}
          limit={limit}
        />
      </div>
    </section>
  );
}
