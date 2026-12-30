"use client";

import { LoaderCircle, Search, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import {
  PAYMENT_STATUSES,
  REQUEST_STATUSES,
  type PaymentStatus,
  type RequestStatus,
} from "@/types/collection-request";
import {
  PAYMENT_STATUS_LABELS,
  REQUEST_STATUS_LABELS,
} from "./request-format";
import {
  DEFAULT_REQUEST_PAGE_LIMIT,
  REQUEST_PAGE_LIMIT_OPTIONS,
  buildRequestsHref,
} from "./request-url";

const filterInputClassName =
  "h-11 min-h-11 w-full rounded-xl border border-input bg-background px-3.5 text-sm text-foreground outline-none transition placeholder:text-muted-foreground/80 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/30 disabled:cursor-not-allowed disabled:opacity-60";

export function RequestFilters({
  search,
  requestStatus,
  paymentStatus,
  limit,
}: {
  search: string;
  requestStatus: RequestStatus | "";
  paymentStatus: PaymentStatus | "";
  limit: number;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [searchValue, setSearchValue] = useState(search);
  const [requestStatusValue, setRequestStatusValue] =
    useState<RequestStatus | "">(requestStatus);
  const [paymentStatusValue, setPaymentStatusValue] =
    useState<PaymentStatus | "">(paymentStatus);
  const [limitValue, setLimitValue] = useState(limit);
  const [syncedProps, setSyncedProps] = useState({
    search,
    requestStatus,
    paymentStatus,
    limit,
  });

  if (
    syncedProps.search !== search ||
    syncedProps.requestStatus !== requestStatus ||
    syncedProps.paymentStatus !== paymentStatus ||
    syncedProps.limit !== limit
  ) {
    setSyncedProps({ search, requestStatus, paymentStatus, limit });
    setSearchValue(search);
    setRequestStatusValue(requestStatus);
    setPaymentStatusValue(paymentStatus);
    setLimitValue(limit);
  }

  const hasActiveFilters =
    Boolean(search) ||
    Boolean(requestStatus) ||
    Boolean(paymentStatus) ||
    limit !== DEFAULT_REQUEST_PAGE_LIMIT;

  function navigate(
    nextSearch: string,
    nextRequestStatus: RequestStatus | "",
    nextPaymentStatus: PaymentStatus | "",
    nextLimit: number,
  ) {
    const href = buildRequestsHref({
      search: nextSearch,
      requestStatus: nextRequestStatus,
      paymentStatus: nextPaymentStatus,
      limit: nextLimit,
    });
    startTransition(() => {
      router.push(href, { scroll: false });
    });
  }

  function handleClear() {
    setSearchValue("");
    setRequestStatusValue("");
    setPaymentStatusValue("");
    setLimitValue(DEFAULT_REQUEST_PAGE_LIMIT);
    startTransition(() => {
      router.push("/admin/requests", { scroll: false });
    });
  }

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        navigate(
          searchValue,
          requestStatusValue,
          paymentStatusValue,
          limitValue,
        );
      }}
      className="flex flex-col gap-3 xl:flex-row xl:items-end"
      role="search"
      aria-label="Search collection requests"
    >
      <div className="min-w-0 flex-1">
        <label
          htmlFor="request-search"
          className="text-xs font-semibold tracking-wide text-muted-foreground uppercase"
        >
          Search
        </label>
        <div className="relative mt-1.5">
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground"
          />
          <input
            id="request-search"
            type="search"
            value={searchValue}
            onChange={(event) => setSearchValue(event.target.value)}
            placeholder="Search by request number or customer name"
            disabled={isPending}
            className={`${filterInputClassName} pl-10`}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:flex lg:flex-wrap lg:items-end">
        <div>
          <label
            htmlFor="request-status-filter"
            className="text-xs font-semibold tracking-wide text-muted-foreground uppercase"
          >
            Request status
          </label>
          <select
            id="request-status-filter"
            value={requestStatusValue}
            onChange={(event) => {
              const value = event.target.value;
              const nextStatus: RequestStatus | "" =
                value === "" ||
                !(REQUEST_STATUSES as readonly string[]).includes(value)
                  ? ""
                  : (value as RequestStatus);
              setRequestStatusValue(nextStatus);
              navigate(
                searchValue,
                nextStatus,
                paymentStatusValue,
                limitValue,
              );
            }}
            disabled={isPending}
            className={`${filterInputClassName} mt-1.5 min-w-40`}
          >
            <option value="">All request statuses</option>
            {REQUEST_STATUSES.map((status) => (
              <option key={status} value={status}>
                {REQUEST_STATUS_LABELS[status]}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="payment-status-filter"
            className="text-xs font-semibold tracking-wide text-muted-foreground uppercase"
          >
            Payment status
          </label>
          <select
            id="payment-status-filter"
            value={paymentStatusValue}
            onChange={(event) => {
              const value = event.target.value;
              const nextStatus: PaymentStatus | "" =
                value === "" ||
                !(PAYMENT_STATUSES as readonly string[]).includes(value)
                  ? ""
                  : (value as PaymentStatus);
              setPaymentStatusValue(nextStatus);
              navigate(
                searchValue,
                requestStatusValue,
                nextStatus,
                limitValue,
              );
            }}
            disabled={isPending}
            className={`${filterInputClassName} mt-1.5 min-w-36`}
          >
            <option value="">All payment statuses</option>
            {PAYMENT_STATUSES.map((status) => (
              <option key={status} value={status}>
                {PAYMENT_STATUS_LABELS[status]}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="request-limit"
            className="text-xs font-semibold tracking-wide text-muted-foreground uppercase"
          >
            Rows per page
          </label>
          <select
            id="request-limit"
            value={String(limitValue)}
            onChange={(event) => {
              const nextLimit = Number(event.target.value);
              setLimitValue(nextLimit);
              navigate(
                searchValue,
                requestStatusValue,
                paymentStatusValue,
                nextLimit,
              );
            }}
            disabled={isPending}
            className={`${filterInputClassName} mt-1.5 min-w-24`}
          >
            {REQUEST_PAGE_LIMIT_OPTIONS.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-2 sm:col-span-2 lg:col-span-1">
          <Button
            type="submit"
            disabled={isPending}
            className="h-11 gap-2 px-4"
          >
            {isPending ? (
              <LoaderCircle aria-hidden="true" className="animate-spin" />
            ) : (
              <Search aria-hidden="true" />
            )}
            {isPending ? "Applying…" : "Apply"}
          </Button>
          {hasActiveFilters ? (
            <Button
              type="button"
              variant="outline"
              onClick={handleClear}
              disabled={isPending}
              className="h-11 gap-2 px-4"
            >
              <X aria-hidden="true" />
              Clear
            </Button>
          ) : null}
        </div>
      </div>
    </form>
  );
}
