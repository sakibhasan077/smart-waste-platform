"use client";

import { useEffect, useId, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import {
  CheckCircle2,
  LoaderCircle,
  Search,
  UserCheck,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Operator, OperatorListResult } from "@/types/operator";
import {
  approveAndAssignRequestAction,
  listActiveOperatorsAction,
} from "./actions";

const isNextControlFlowError = (error: unknown): boolean => {
  const digest =
    typeof error === "object" && error !== null && "digest" in error
      ? (error as { digest?: unknown }).digest
      : undefined;
  return (
    typeof digest === "string" &&
    (digest.startsWith("NEXT_REDIRECT") || digest.startsWith("NEXT_NOT_FOUND"))
  );
};

type Props = {
  requestId: string;
  requestNumber: string;
};

const PAGE_LIMIT = 10;

const emptyList: OperatorListResult = {
  operators: [],
  pagination: { page: 1, limit: PAGE_LIMIT, total: 0, totalPages: 0 },
};

export function ApproveAssignOperator({ requestId, requestNumber }: Props) {
  const router = useRouter();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const pendingRef = useRef(false);
  const fieldIdPrefix = useId();
  const titleId = `${fieldIdPrefix}-title`;
  const descriptionId = `${fieldIdPrefix}-description`;
  const searchId = `${fieldIdPrefix}-search`;

  const [isOpen, setIsOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isSubmitting, startSubmitTransition] = useTransition();
  const [operators, setOperators] = useState<Operator[]>(emptyList.operators);
  const [pagination, setPagination] = useState(emptyList.pagination);
  const [searchInput, setSearchInput] = useState("");
  const [activeSearch, setActiveSearch] = useState("");
  const [page, setPage] = useState(1);
  const [selectedOperatorId, setSelectedOperatorId] = useState<string>("");
  const [selectedOperator, setSelectedOperator] = useState<Operator | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (isOpen && !dialog.open) dialog.showModal();
    if (!isOpen && dialog.open) dialog.close();
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;

    let cancelled = false;
    const load = async () => {
      setIsLoading(true);
      setLoadError(null);
      try {
        const result = await listActiveOperatorsAction({
          page,
          limit: PAGE_LIMIT,
          search: activeSearch,
        });
        if (cancelled) return;
        if (!result.success) {
          setOperators([]);
          setPagination({ ...emptyList.pagination, page, limit: PAGE_LIMIT });
          setLoadError(result.message);
          return;
        }
        setOperators(result.data.operators);
        setPagination(result.data.pagination);
      } catch (error) {
        if (isNextControlFlowError(error)) {
          throw error;
        }
        if (cancelled) return;
        setOperators([]);
        setPagination({ ...emptyList.pagination, page, limit: PAGE_LIMIT });
        setLoadError("Unable to load active Operators. Please try again.");
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    };

    void load();
    return () => {
      cancelled = true;
    };
  }, [isOpen, page, activeSearch]);

  function resetState() {
    setSearchInput("");
    setActiveSearch("");
    setPage(1);
    setSelectedOperatorId("");
    setSelectedOperator(null);
    setConfirming(false);
    setLoadError(null);
    setOperators([]);
    setPagination(emptyList.pagination);
  }

  function openDialog() {
    resetState();
    setIsOpen(true);
  }

  function closeDialog() {
    if (isSubmitting || pendingRef.current) return;
    setIsOpen(false);
    resetState();
  }

  function onSearchSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPage(1);
    setActiveSearch(searchInput.trim());
    setConfirming(false);
  }

  function onSelectOperator(operator: Operator) {
    setSelectedOperatorId(operator.id);
    setSelectedOperator(operator);
    setConfirming(false);
  }

  function submitApproval() {
    if (!selectedOperatorId || isSubmitting || pendingRef.current) return;
    pendingRef.current = true;

    startSubmitTransition(async () => {
      try {
        const result = await approveAndAssignRequestAction(
          requestId,
          selectedOperatorId,
        );
        if (!result.success) {
          toast.error(result.message);
          if (result.status === 409) {
            router.refresh();
          }
          return;
        }
        toast.success(
          result.message || "Collection request approved and assigned successfully.",
        );
        setIsOpen(false);
        resetState();
        router.refresh();
      } catch (error) {
        if (isNextControlFlowError(error)) {
          throw error;
        }
        toast.error("Unable to approve and assign this request. Please try again.");
      } finally {
        pendingRef.current = false;
      }
    });
  }

  return (
    <>
      <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm shadow-foreground/5">
        <div className="flex flex-col gap-4 border-b border-border/70 px-5 py-4 sm:flex-row sm:items-start sm:justify-between sm:px-6">
          <div>
            <p className="text-xs font-semibold tracking-[0.16em] text-secondary uppercase">
              Request action
            </p>
            <h2 className="mt-2 font-heading text-base font-semibold text-foreground">
              Approve &amp; Assign Operator
            </h2>
            <p className="mt-1 text-sm leading-6 text-muted-foreground">
              Select an active Operator to approve this request and assign the pickup.
              The request status will change to Approved after a successful assignment.
            </p>
          </div>
          <Button type="button" onClick={openDialog} className="h-10 gap-2 px-4">
            <UserCheck aria-hidden="true" className="size-4" />
            Approve &amp; Assign
          </Button>
        </div>
        <div className="px-5 py-4 text-sm text-muted-foreground sm:px-6">
          This action is available because the request is currently{" "}
          <span className="font-medium text-foreground">Requested</span>.
        </div>
      </div>

      <dialog
        ref={dialogRef}
        aria-labelledby={titleId}
        aria-describedby={descriptionId}
        className="m-auto max-h-[min(92dvh,960px)] w-[min(94vw,860px)] overflow-y-auto rounded-2xl border border-border bg-card p-0 text-foreground shadow-2xl backdrop:bg-foreground/35"
        onCancel={(event) => {
          event.preventDefault();
          closeDialog();
        }}
        onClose={() => {
          if (!isSubmitting && !pendingRef.current) {
            setIsOpen(false);
          }
        }}
        onClick={(event) => {
          if (event.target === dialogRef.current) closeDialog();
        }}
      >
        <div>
          <header className="flex items-start justify-between gap-4 border-b border-border/70 px-5 py-4 sm:px-6">
            <div>
              <h2 id={titleId} className="font-heading text-xl font-bold">
                Approve &amp; Assign Operator
              </h2>
              <p id={descriptionId} className="mt-1 text-sm text-muted-foreground">
                Request <span className="font-medium text-foreground">{requestNumber}</span>.
                Choose one active Operator, then confirm the approval.
              </p>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label="Close approve and assign dialog"
              onClick={closeDialog}
              disabled={isSubmitting}
            >
              <X aria-hidden="true" />
            </Button>
          </header>

          <div className="space-y-5 px-5 py-5 sm:px-6">
            <form onSubmit={onSearchSubmit} className="flex flex-col gap-3 sm:flex-row">
              <div className="min-w-0 flex-1">
                <label htmlFor={searchId} className="sr-only">
                  Search active Operators
                </label>
                <input
                  id={searchId}
                  type="search"
                  value={searchInput}
                  onChange={(event) => setSearchInput(event.target.value)}
                  placeholder="Search active Operators by name or email"
                  className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm text-foreground shadow-xs outline-none transition-[border-color,box-shadow] placeholder:text-muted-foreground/80 focus-visible:border-primary/40 focus-visible:ring-[3px] focus-visible:ring-primary/12"
                  disabled={isSubmitting}
                />
              </div>
              <Button type="submit" variant="outline" className="h-10 gap-2" disabled={isLoading || isSubmitting}>
                <Search aria-hidden="true" className="size-4" />
                Search
              </Button>
            </form>

            <div className="overflow-hidden rounded-xl border border-border">
              <div className="flex items-center justify-between gap-3 border-b border-border/70 bg-muted/30 px-4 py-3">
                <p className="text-sm font-medium text-foreground">Active Operators</p>
                <p className="text-xs text-muted-foreground tabular-nums">
                  {pagination.total} {pagination.total === 1 ? "operator" : "operators"}
                </p>
              </div>

              {isLoading ? (
                <div className="flex min-h-40 items-center justify-center gap-2 px-4 py-8 text-sm text-muted-foreground">
                  <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />
                  Loading active Operators...
                </div>
              ) : loadError ? (
                <div className="px-4 py-8 text-sm text-destructive" role="alert">{loadError}</div>
              ) : operators.length === 0 ? (
                <div className="px-4 py-8 text-sm text-muted-foreground">
                  {activeSearch
                    ? "No active Operators match this search."
                    : "No active Operators are available right now."}
                </div>
              ) : (
                <ul className="divide-y divide-border/70">
                  {operators.map((operator) => {
                    const selected = selectedOperatorId === operator.id;
                    return (
                      <li key={operator.id}>
                        <label className={`flex cursor-pointer items-start gap-3 px-4 py-3 transition-colors ${selected ? "bg-primary/5" : "hover:bg-muted/20"}`}>
                          <input
                            type="radio"
                            name="operatorId"
                            value={operator.id}
                            checked={selected}
                            onChange={() => onSelectOperator(operator)}
                            disabled={isSubmitting}
                            className="mt-1 size-4 accent-[#174C3C]"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <p className="text-sm font-medium text-foreground">{operator.name}</p>
                              <span className="rounded-full border border-primary/15 bg-primary/5 px-2 py-0.5 text-[11px] font-medium text-primary">
                                Active
                              </span>
                            </div>
                            <p className="mt-0.5 break-all text-sm text-muted-foreground">{operator.email}</p>
                            {operator.phoneNumber ? (
                              <p className="mt-0.5 text-sm text-muted-foreground tabular-nums">{operator.phoneNumber}</p>
                            ) : null}
                          </div>
                        </label>
                      </li>
                    );
                  })}
                </ul>
              )}

              <div className="flex flex-col gap-3 border-t border-border/70 bg-muted/20 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-xs text-muted-foreground tabular-nums">
                  Page {pagination.totalPages === 0 ? 0 : pagination.page} of {pagination.totalPages}
                </p>
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setPage((current) => Math.max(1, current - 1))}
                    disabled={isLoading || isSubmitting || pagination.page <= 1}
                  >
                    Previous
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setPage((current) => current + 1)}
                    disabled={
                      isLoading ||
                      isSubmitting ||
                      pagination.totalPages === 0 ||
                      pagination.page >= pagination.totalPages
                    }
                  >
                    Next
                  </Button>
                </div>
              </div>
            </div>

            {selectedOperator ? (
              <div className="rounded-xl border border-primary/15 bg-primary/5 px-4 py-3 text-sm">
                <p className="font-medium text-foreground">Selected Operator</p>
                <p className="mt-1 text-muted-foreground">
                  <span className="font-medium text-foreground">{selectedOperator.name}</span> ({selectedOperator.email})
                </p>
              </div>
            ) : null}

            {confirming && selectedOperator ? (
              <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950">
                <p className="font-medium">Confirm approval and assignment</p>
                <p className="mt-1 leading-6">
                  This will approve request <span className="font-medium">{requestNumber}</span> and assign it to{" "}
                  <span className="font-medium">{selectedOperator.name}</span>. The request will move to Approved.
                </p>
              </div>
            ) : null}
          </div>

          <footer className="flex flex-col-reverse gap-2 border-t border-border/70 bg-muted/20 px-5 py-4 sm:flex-row sm:justify-end sm:px-6">
            <Button type="button" variant="outline" onClick={closeDialog} disabled={isSubmitting}>
              Cancel
            </Button>
            {!confirming ? (
              <Button
                type="button"
                onClick={() => setConfirming(true)}
                disabled={!selectedOperatorId || isLoading || isSubmitting}
                className="min-w-40 gap-2"
              >
                Continue
              </Button>
            ) : (
              <Button
                type="button"
                onClick={() => void submitApproval()}
                disabled={!selectedOperatorId || isSubmitting}
                className="min-w-44 gap-2"
              >
                {isSubmitting ? (
                  <LoaderCircle aria-hidden="true" className="animate-spin" />
                ) : (
                  <CheckCircle2 aria-hidden="true" className="size-4" />
                )}
                {isSubmitting ? "Approving..." : "Confirm Approve & Assign"}
              </Button>
            )}
          </footer>
        </div>
      </dialog>
    </>
  );
}
