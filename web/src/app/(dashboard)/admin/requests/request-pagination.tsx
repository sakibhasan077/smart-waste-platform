import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import type {
  CollectionRequestPagination as CollectionRequestPaginationData,
  PaymentStatus,
  RequestStatus,
} from "@/types/collection-request";
import { buildRequestsHref } from "./request-url";

export function RequestPagination({
  pagination,
  search,
  requestStatus,
  paymentStatus,
  limit,
}: {
  pagination: CollectionRequestPaginationData;
  search: string;
  requestStatus: RequestStatus | "";
  paymentStatus: PaymentStatus | "";
  limit: number;
}) {
  const { page, total, totalPages } = pagination;
  if (total === 0) {
    return null;
  }

  const safeTotalPages = Math.max(totalPages, 1);
  const start = (page - 1) * pagination.limit + 1;
  const end = Math.min(page * pagination.limit, total);
  const hasPrevious = page > 1;
  const hasNext = page < safeTotalPages;
  const enabledLinkClassName = buttonVariants({
    variant: "outline",
    className: "h-9 gap-1.5 px-3",
  });
  const disabledLinkClassName = buttonVariants({
    variant: "outline",
    className: "pointer-events-none h-9 gap-1.5 px-3 opacity-50",
  });

  return (
    <div className="flex flex-col gap-3 border-t border-border/70 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
      <p className="text-sm text-muted-foreground">
        Showing{" "}
        <span className="font-semibold text-foreground tabular-nums">
          {start}–{end}
        </span>{" "}
        of{" "}
        <span className="font-semibold text-foreground tabular-nums">
          {total}
        </span>{" "}
        {total === 1 ? "collection request" : "collection requests"}
      </p>

      <nav
        aria-label="Collection request list pagination"
        className="flex flex-wrap items-center gap-2"
      >
        <span className="text-sm text-muted-foreground">
          Page{" "}
          <span className="font-semibold text-foreground tabular-nums">
            {page}
          </span>{" "}
          of{" "}
          <span className="font-semibold text-foreground tabular-nums">
            {safeTotalPages}
          </span>
        </span>

        {hasPrevious ? (
          <Link
            href={buildRequestsHref({
              page: page - 1,
              limit,
              search,
              requestStatus,
              paymentStatus,
            })}
            aria-label="Previous page"
            className={enabledLinkClassName}
          >
            <ChevronLeft aria-hidden="true" />
            Previous
          </Link>
        ) : (
          <span aria-disabled="true" className={disabledLinkClassName}>
            <ChevronLeft aria-hidden="true" />
            Previous
          </span>
        )}

        {hasNext ? (
          <Link
            href={buildRequestsHref({
              page: page + 1,
              limit,
              search,
              requestStatus,
              paymentStatus,
            })}
            aria-label="Next page"
            className={enabledLinkClassName}
          >
            Next
            <ChevronRight aria-hidden="true" />
          </Link>
        ) : (
          <span aria-disabled="true" className={disabledLinkClassName}>
            Next
            <ChevronRight aria-hidden="true" />
          </span>
        )}
      </nav>
    </div>
  );
}
