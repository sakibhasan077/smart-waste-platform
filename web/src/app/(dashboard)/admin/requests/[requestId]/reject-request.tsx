"use client";

import { useEffect, useId, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { LoaderCircle, X, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { rejectCollectionRequestAction } from "./actions";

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

const MAX_REASON_LENGTH = 500;

export function RejectRequest({ requestId, requestNumber }: Props) {
  const router = useRouter();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const pendingRef = useRef(false);
  const fieldIdPrefix = useId();
  const titleId = `${fieldIdPrefix}-title`;
  const descriptionId = `${fieldIdPrefix}-description`;
  const reasonId = `${fieldIdPrefix}-reason`;
  const reasonHintId = `${fieldIdPrefix}-reason-hint`;

  const [isOpen, setIsOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [isSubmitting, startSubmitTransition] = useTransition();

  const trimmedReason = reason.trim();
  const reasonLength = reason.length;
  const reasonTooLong = reasonLength > MAX_REASON_LENGTH;
  const reasonMissing = trimmedReason.length === 0;
  const canSubmit = !reasonMissing && !reasonTooLong && !isSubmitting;

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (isOpen && !dialog.open) dialog.showModal();
    if (!isOpen && dialog.open) dialog.close();
  }, [isOpen]);

  function resetState() {
    setReason("");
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

  function submitRejection() {
    if (!canSubmit || pendingRef.current) return;
    pendingRef.current = true;

    startSubmitTransition(async () => {
      try {
        const result = await rejectCollectionRequestAction(requestId, trimmedReason);
        if (!result.success) {
          toast.error(result.message);
          if (result.status === 409) {
            router.refresh();
          }
          return;
        }
        toast.success(result.message || "Collection request rejected successfully.");
        setIsOpen(false);
        resetState();
        router.refresh();
      } catch (error) {
        if (isNextControlFlowError(error)) {
          throw error;
        }
        toast.error("Unable to reject this request. Please try again.");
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
              Reject Request
            </h2>
            <p className="mt-1 text-sm leading-6 text-muted-foreground">
              Reject this requested pickup when it cannot be approved. A rejection reason
              is required and will be saved with the request.
            </p>
          </div>
          <Button
            type="button"
            variant="destructive"
            onClick={openDialog}
            className="h-10 gap-2 px-4"
          >
            <XCircle aria-hidden="true" className="size-4" />
            Reject Request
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
        className="m-auto max-h-[min(92dvh,960px)] w-[min(94vw,720px)] overflow-y-auto rounded-2xl border border-border bg-card p-0 text-foreground shadow-2xl backdrop:bg-foreground/35"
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
                Reject Request
              </h2>
              <p id={descriptionId} className="mt-1 text-sm text-muted-foreground">
                Request <span className="font-medium text-foreground">{requestNumber}</span>.
                Provide a clear reason before confirming the rejection.
              </p>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label="Close reject request dialog"
              onClick={closeDialog}
              disabled={isSubmitting}
            >
              <X aria-hidden="true" />
            </Button>
          </header>

          <div className="space-y-4 px-5 py-5 sm:px-6">
            <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950">
              <p className="font-medium">Confirm rejection</p>
              <p className="mt-1 leading-6">
                This will reject request <span className="font-medium">{requestNumber}</span>.
                The request status will change to Rejected.
              </p>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between gap-3">
                <label htmlFor={reasonId} className="text-sm font-medium text-foreground">
                  Rejection reason <span className="text-destructive">*</span>
                </label>
                <p
                  className={`text-xs tabular-nums ${
                    reasonTooLong ? "text-destructive" : "text-muted-foreground"
                  }`}
                  aria-live="polite"
                >
                  {reasonLength}/{MAX_REASON_LENGTH}
                </p>
              </div>
              <textarea
                id={reasonId}
                name="reason"
                value={reason}
                onChange={(event) => setReason(event.target.value)}
                rows={5}
                maxLength={MAX_REASON_LENGTH}
                required
                disabled={isSubmitting}
                aria-describedby={reasonHintId}
                aria-invalid={reasonTooLong || undefined}
                placeholder="Explain why this collection request is being rejected..."
                className="min-h-32 w-full rounded-xl border border-input bg-background px-3 py-2.5 text-sm text-foreground shadow-xs outline-none transition-[border-color,box-shadow] placeholder:text-muted-foreground/80 focus-visible:border-primary/40 focus-visible:ring-[3px] focus-visible:ring-primary/12 disabled:cursor-not-allowed disabled:opacity-60"
              />
              <p id={reasonHintId} className="text-xs leading-5 text-muted-foreground">
                Required. The reason is trimmed before submission and can be up to 500 characters.
              </p>
              {reasonTooLong ? (
                <p className="text-xs text-destructive" role="alert">
                  Rejection reason must be at most 500 characters.
                </p>
              ) : null}
            </div>
          </div>

          <footer className="flex flex-col-reverse gap-2 border-t border-border/70 bg-muted/20 px-5 py-4 sm:flex-row sm:justify-end sm:px-6">
            <Button type="button" variant="outline" onClick={closeDialog} disabled={isSubmitting}>
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={() => submitRejection()}
              disabled={!canSubmit}
              className="min-w-40 gap-2"
            >
              {isSubmitting ? (
                <LoaderCircle aria-hidden="true" className="animate-spin" />
              ) : (
                <XCircle aria-hidden="true" className="size-4" />
              )}
              {isSubmitting ? "Rejecting..." : "Confirm Reject"}
            </Button>
          </footer>
        </div>
      </dialog>
    </>
  );
}
