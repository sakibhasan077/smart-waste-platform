"use client";

import { LoaderCircle, Search, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import type { OperatorStatus } from "@/types/operator";
import {
  DEFAULT_OPERATOR_PAGE_LIMIT,
  OPERATOR_PAGE_LIMIT_OPTIONS,
  buildOperatorsHref,
} from "./operator-url";

const filterInputClassName =
  "h-11 min-h-11 w-full rounded-xl border border-input bg-background px-3.5 text-sm text-foreground outline-none transition placeholder:text-muted-foreground/80 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/30 disabled:cursor-not-allowed disabled:opacity-60";

export function OperatorFilters({
  search,
  status,
  limit,
}: {
  search: string;
  status: OperatorStatus | "";
  limit: number;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [searchValue, setSearchValue] = useState(search);
  const [statusValue, setStatusValue] = useState<OperatorStatus | "">(status);
  const [limitValue, setLimitValue] = useState(limit);

  const hasActiveFilters =
    Boolean(search) ||
    Boolean(status) ||
    limit !== DEFAULT_OPERATOR_PAGE_LIMIT;

  function navigate(
    nextSearch: string,
    nextStatus: OperatorStatus | "",
    nextLimit: number,
  ) {
    const href = buildOperatorsHref({
      search: nextSearch,
      status: nextStatus,
      limit: nextLimit,
    });
    startTransition(() => {
      router.push(href, { scroll: false });
    });
  }

  function handleClear() {
    setSearchValue("");
    setStatusValue("");
    setLimitValue(DEFAULT_OPERATOR_PAGE_LIMIT);
    startTransition(() => {
      router.push("/admin/operators", { scroll: false });
    });
  }

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        navigate(searchValue, statusValue, limitValue);
      }}
      className="flex flex-col gap-3 lg:flex-row lg:items-end"
      role="search"
    >
      <div className="min-w-0 flex-1">
        <label
          htmlFor="operator-search"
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
            id="operator-search"
            type="search"
            value={searchValue}
            onChange={(event) => setSearchValue(event.target.value)}
            placeholder="Search by name, email, or phone"
            disabled={isPending}
            className={`${filterInputClassName} pl-10`}
          />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:flex sm:flex-wrap sm:items-end">
        <div>
          <label
            htmlFor="operator-status-filter"
            className="text-xs font-semibold tracking-wide text-muted-foreground uppercase"
          >
            Status
          </label>
          <select
            id="operator-status-filter"
            value={statusValue}
            onChange={(event) => {
              const nextStatus =
                event.target.value === "active" || event.target.value === "banned"
                  ? event.target.value
                  : "";
              setStatusValue(nextStatus);
              navigate(searchValue, nextStatus, limitValue);
            }}
            disabled={isPending}
            className={`${filterInputClassName} mt-1.5 min-w-36`}
          >
            <option value="">All statuses</option>
            <option value="active">Active</option>
            <option value="banned">Banned</option>
          </select>
        </div>

        <div>
          <label
            htmlFor="operator-limit"
            className="text-xs font-semibold tracking-wide text-muted-foreground uppercase"
          >
            Rows per page
          </label>
          <select
            id="operator-limit"
            value={String(limitValue)}
            onChange={(event) => {
              const nextLimit = Number(event.target.value);
              setLimitValue(nextLimit);
              navigate(searchValue, statusValue, nextLimit);
            }}
            disabled={isPending}
            className={`${filterInputClassName} mt-1.5 min-w-24`}
          >
            {OPERATOR_PAGE_LIMIT_OPTIONS.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
        </div>

        <div className="col-span-2 flex items-center gap-2 sm:col-span-1">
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
