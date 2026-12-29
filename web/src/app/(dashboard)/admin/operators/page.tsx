import Link from "next/link";
import { redirect } from "next/navigation";
import { Eye, UsersRound } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import {
  getOperators,
  OperatorApiError,
} from "@/lib/services/operator-service";
import type {
  OperatorListParams,
  OperatorListResult,
  OperatorStatus,
} from "@/types/operator";
import { OperatorConvertDialog } from "./operator-convert-dialog";
import { OperatorCreateDialog } from "./operator-create-dialog";
import { OperatorEditDialog } from "./operator-edit-dialog";
import { OperatorFilters } from "./operator-filters";
import { OperatorPagination } from "./operator-pagination";
import { OperatorStatusBadge } from "./operator-status-badge";
import {
  formatOperatorDate,
  getOperatorInitials,
} from "./operator-format";
import {
  DEFAULT_OPERATOR_PAGE_LIMIT,
  OPERATOR_PAGE_LIMIT_OPTIONS,
  buildOperatorsHref,
} from "./operator-url";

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
    return DEFAULT_OPERATOR_PAGE_LIMIT;
  }

  const trimmed = value.trim();
  if (!/^\d+$/.test(trimmed)) {
    return DEFAULT_OPERATOR_PAGE_LIMIT;
  }

  const parsed = Number(trimmed);
  return OPERATOR_PAGE_LIMIT_OPTIONS.some((option) => option === parsed)
    ? parsed
    : DEFAULT_OPERATOR_PAGE_LIMIT;
};

const loadOperators = async (
  params: OperatorListParams,
): Promise<OperatorListResult> => {
  try {
    return await getOperators(params);
  } catch (error) {
    if (error instanceof OperatorApiError) {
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

export default async function OperatorsPage({
  searchParams,
}: {
  searchParams: Promise<SearchParamsRecord>;
}) {
  const resolvedSearchParams = await searchParams;
  const page = parsePage(readSingleValue(resolvedSearchParams.page));
  const limit = parseLimit(readSingleValue(resolvedSearchParams.limit));
  const search = readSingleValue(resolvedSearchParams.search)?.trim() ?? "";
  const rawStatus = readSingleValue(resolvedSearchParams.status)?.trim();
  const status: OperatorStatus | "" =
    rawStatus === "active" || rawStatus === "banned" ? rawStatus : "";

  const result = await loadOperators({
    page,
    limit,
    ...(search ? { search } : {}),
    ...(status ? { status } : {}),
  });

  const { operators, pagination } = result;

  if (pagination.totalPages === 0 && page > 1) {
    redirect(buildOperatorsHref({ limit, search, status }));
  }
  if (pagination.totalPages > 0 && page > pagination.totalPages) {
    redirect(
      buildOperatorsHref({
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
            Team management
          </p>
          <h1 className="mt-2 font-heading text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            Operators
          </h1>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            Create Operator accounts, convert existing Customers, and keep Operator contact
            details up to date.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <p className="inline-flex w-fit items-center gap-2 rounded-full border border-border bg-card px-3.5 py-2 text-sm text-muted-foreground">
            <span className="font-semibold text-foreground tabular-nums">
              {total}
            </span>
            {total === 1 ? "operator" : "operators"}
          </p>
          <OperatorConvertDialog />
          <OperatorCreateDialog />
        </div>
      </header>

      <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm shadow-foreground/5">
        <div className="flex flex-col gap-1 border-b border-border/70 px-5 py-4 sm:px-6">
          <h2 className="font-heading text-base font-semibold text-foreground">
            Operator directory
          </h2>
          <p className="text-sm text-muted-foreground">
            Active and banned Operator accounts are listed here. Search by name, email, or
            phone number.
          </p>
        </div>

        <div className="border-b border-border/70 px-5 py-4 sm:px-6">
          <OperatorFilters
            key={`${search}|${status}|${limit}`}
            search={search}
            status={status}
            limit={limit}
          />
        </div>

        {operators.length === 0 ? (
          <div className="flex min-h-64 flex-col items-center justify-center px-6 py-12 text-center">
            <span
              aria-hidden="true"
              className="flex size-12 items-center justify-center rounded-2xl bg-primary/8 text-primary"
            >
              <UsersRound className="size-5" />
            </span>
            <h3 className="mt-4 font-heading text-base font-semibold text-foreground">
              {hasFilters ? "No operators match your filters" : "No operators yet"}
            </h3>
            <p className="mt-1 max-w-md text-sm leading-6 text-muted-foreground">
              {hasFilters
                ? "Try a different search term or status, or clear the filters to see all Operators."
                : "Create an Operator account or convert an existing Customer to get started."}
            </p>
            {hasFilters ? (
              <Link
                href="/admin/operators"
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
            <table className="w-full min-w-[940px] border-collapse text-left">
              <caption className="sr-only">
                Operators with name, email, phone number, account status, creation date, and
                actions
              </caption>
              <thead className="bg-muted/40">
                <tr className="border-b border-border/70">
                  <th
                    scope="col"
                    className="px-5 py-3 text-xs font-semibold tracking-wide text-muted-foreground uppercase sm:px-6"
                  >
                    Name
                  </th>
                  <th
                    scope="col"
                    className="px-5 py-3 text-xs font-semibold tracking-wide text-muted-foreground uppercase"
                  >
                    Email
                  </th>
                  <th
                    scope="col"
                    className="px-5 py-3 text-xs font-semibold tracking-wide text-muted-foreground uppercase"
                  >
                    Phone number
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
                {operators.map((operator) => (
                  <tr
                    key={operator.id}
                    className="align-middle transition-colors hover:bg-muted/25"
                  >
                    <td className="px-5 py-4 sm:px-6">
                      <div className="flex min-w-44 items-center gap-3">
                        <span
                          aria-hidden="true"
                          className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary"
                        >
                          {getOperatorInitials(operator.name)}
                        </span>
                        <span className="font-semibold text-foreground">
                          {operator.name}
                        </span>
                      </div>
                    </td>
                    <td className="max-w-72 px-5 py-4 text-sm text-muted-foreground">
                      <a
                        href={`mailto:${operator.email}`}
                        className="break-all underline-offset-4 hover:text-primary hover:underline"
                      >
                        {operator.email}
                      </a>
                    </td>
                    <td className="whitespace-nowrap px-5 py-4 text-sm">
                      {operator.phoneNumber ? (
                        <a
                          href={`tel:${operator.phoneNumber}`}
                          className="text-foreground tabular-nums underline-offset-4 hover:text-primary hover:underline"
                        >
                          {operator.phoneNumber}
                        </a>
                      ) : (
                        <span className="text-muted-foreground">Not provided</span>
                      )}
                    </td>
                    <td className="px-5 py-4">
                      <OperatorStatusBadge status={operator.status} />
                    </td>
                    <td className="whitespace-nowrap px-5 py-4 text-sm text-muted-foreground">
                      {operator.createdAt ? (
                        <time dateTime={operator.createdAt}>
                          {formatOperatorDate(operator.createdAt)}
                        </time>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td className="whitespace-nowrap px-5 py-4 text-right sm:px-6">
                      <div className="flex items-center justify-end gap-2">
                        <Link
                          href={`/admin/operators/${encodeURIComponent(operator.id)}`}
                          aria-label={`View details for ${operator.name}`}
                          className={buttonVariants({
                            variant: "outline",
                            size: "sm",
                            className: "gap-2",
                          })}
                        >
                          <Eye aria-hidden="true" />
                          View
                        </Link>
                        <OperatorEditDialog operator={operator} />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <OperatorPagination
          pagination={pagination}
          search={search}
          status={status}
          limit={limit}
        />
      </div>
    </section>
  );
}
