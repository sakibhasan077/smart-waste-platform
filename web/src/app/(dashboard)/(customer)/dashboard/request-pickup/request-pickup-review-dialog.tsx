"use client";

import { AlertCircle, Clock3, LoaderCircle, ShieldCheck, X } from "lucide-react";
import Image from "next/image";
import { useEffect, useId, useRef } from "react";
import { Button } from "@/components/ui/button";
import type { CollectionRequestPreview } from "@/types/collection-request";
import {
  formatBdt,
  formatLineSubtotal,
  formatPickupDate,
  formatReviewExpiry,
  getTimeSlotLabel,
  getTimeSlotOption,
} from "./request-pickup-format";

interface RequestPickupReviewDialogProps {
  isOpen: boolean;
  preview: CollectionRequestPreview;
  isSubmitting: boolean;
  errorMessage: string | null;
  isRetryable: boolean;
  needsFreshReview: boolean;
  isSubmissionLocked: boolean;
  onClose: () => void;
  onConfirm: () => void;
}

export function RequestPickupReviewDialog({
  isOpen,
  preview,
  isSubmitting,
  errorMessage,
  isRetryable,
  needsFreshReview,
  isSubmissionLocked,
  onClose,
  onConfirm,
}: RequestPickupReviewDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const descriptionId = useId();
  const slotOption = getTimeSlotOption(preview.preferredTimeSlot);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (isOpen && !dialog.open) dialog.showModal();
    if (!isOpen && dialog.open) dialog.close();
  }, [isOpen]);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      aria-describedby={descriptionId}
      className="m-auto max-h-[min(92dvh,900px)] w-[min(94vw,760px)] overflow-y-auto rounded-2xl border border-border bg-card p-0 text-foreground shadow-2xl backdrop:bg-foreground/35"
      onCancel={(event) => {
        event.preventDefault();
        if (!isSubmitting && !isSubmissionLocked) onClose();
      }}
      onClick={(event) => {
        if (
          event.target === dialogRef.current &&
          !isSubmitting &&
          !isSubmissionLocked
        ) {
          onClose();
        }
      }}
    >
      <div className="flex items-start justify-between gap-4 border-b border-border/70 px-5 py-4 sm:px-6">
        <div>
          <p className="text-xs font-semibold tracking-[0.16em] text-secondary uppercase">
            Step 4 of 4
          </p>
          <h2
            id={titleId}
            className="mt-1 font-heading text-xl font-bold text-foreground"
          >
            Review your pickup request
          </h2>
          <p
            id={descriptionId}
            className="mt-1 text-sm leading-6 text-muted-foreground"
          >
            Check the details and server-calculated pricing before submitting.
          </p>
        </div>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label="Close review and return to editing"
          onClick={onClose}
          disabled={isSubmitting || isSubmissionLocked}
        >
          <X aria-hidden="true" />
        </Button>
      </div>

      <div className="space-y-5 px-5 py-5 sm:px-6">
        <div className="flex items-start gap-3 rounded-xl border border-primary/15 bg-primary/4.5 px-4 py-3">
          <Clock3
            aria-hidden="true"
            className="mt-0.5 size-4.5 shrink-0 text-primary"
          />
          <p className="text-sm leading-5 text-foreground">
            Pricing is locked for this review until{" "}
            <span className="font-semibold">
              {formatReviewExpiry(preview.reviewExpiresAt)}
            </span>
            .
          </p>
        </div>

        {errorMessage ? (
          <div
            role="alert"
            className="flex items-start gap-3 rounded-xl border border-destructive/25 bg-destructive/5 px-4 py-3 text-sm text-destructive"
          >
            <AlertCircle
              aria-hidden="true"
              className="mt-0.5 size-4.5 shrink-0"
            />
            <div className="leading-6">
              <p>{errorMessage}</p>
              {isRetryable && !needsFreshReview ? (
                <p className="mt-1 text-xs text-muted-foreground">
                  {isSubmissionLocked
                    ? "Retry with the same request details to confirm whether it was received. Editing is locked until this submission is resolved."
                    : "Your submission key is preserved, so it is safe to try again."}
                </p>
              ) : null}
              {needsFreshReview ? (
                <p className="mt-1 text-xs text-muted-foreground">
                  Refresh the review to get a fresh server-calculated price
                  before submitting.
                </p>
              ) : null}
            </div>
          </div>
        ) : null}

        <section aria-labelledby={`${titleId}-pickup`}>
          <h3
            id={`${titleId}-pickup`}
            className="font-heading text-base font-semibold text-foreground"
          >
            Pickup details
          </h3>
          <dl className="mt-3 grid gap-4 rounded-xl border border-border bg-background/50 p-4 sm:grid-cols-2">
            <div>
              <dt className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                Collection area
              </dt>
              <dd className="mt-1 text-sm font-medium text-foreground">
                {preview.serviceArea.name}
                <span className="block text-xs font-normal text-muted-foreground">
                  {preview.serviceArea.cityOrDistrict}
                </span>
              </dd>
            </div>
            <div>
              <dt className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                Preferred pickup
              </dt>
              <dd className="mt-1 text-sm font-medium text-foreground">
                {formatPickupDate(preview.preferredPickupDate)}
                <span className="block text-xs font-normal text-muted-foreground">
                  {getTimeSlotLabel(preview.preferredTimeSlot)}
                  {slotOption ? ` · ${slotOption.range}` : ""}
                </span>
              </dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                Pickup address
              </dt>
              <dd className="mt-1 text-sm leading-6 break-words whitespace-pre-line text-foreground">
                {preview.pickupAddress}
              </dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                Additional instructions
              </dt>
              <dd className="mt-1 text-sm leading-6 break-words whitespace-pre-line text-muted-foreground">
                {preview.additionalInstructions || "None provided."}
              </dd>
            </div>
          </dl>
        </section>

        <section aria-labelledby={`${titleId}-items`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3
              id={`${titleId}-items`}
              className="font-heading text-base font-semibold text-foreground"
            >
              Waste items ({preview.items.length})
            </h3>
            <p className="text-xs text-muted-foreground">
              Price per kg is current catalog pricing.
            </p>
          </div>
          <ul className="mt-3 divide-y divide-border/70 rounded-xl border border-border bg-background/50">
            {preview.items.map((item) => (
              <li
                key={item.categoryId}
                className="flex flex-col gap-3 p-4 sm:flex-row sm:items-start sm:justify-between"
              >
                <div className="flex min-w-0 items-start gap-3">
                  {item.imageUrl ? (
                    <div className="relative size-14 shrink-0 overflow-hidden rounded-lg border border-border bg-muted">
                      <Image
                        src={item.imageUrl}
                        alt={`Uploaded photo for ${item.categoryName}`}
                        fill
                        unoptimized
                        sizes="56px"
                        className="object-cover"
                      />
                    </div>
                  ) : null}
                  <div className="min-w-0">
                    <p className="font-semibold text-foreground">
                      {item.categoryName}
                    </p>
                    <p className="mt-1 text-sm text-muted-foreground tabular-nums">
                      {item.estimatedWeight} kg × {formatBdt(item.pricePerKg)} / kg
                    </p>
                    {item.description ? (
                      <p className="mt-1 text-sm leading-6 break-words whitespace-pre-line text-muted-foreground">
                        {item.description}
                      </p>
                    ) : null}
                  </div>
                </div>
                <div className="shrink-0 sm:text-right">
                  <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                    Line subtotal
                  </p>
                  <p className="mt-1 font-semibold text-foreground tabular-nums">
                    {formatLineSubtotal(item.lineSubtotal)}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </section>

        <div className="flex flex-col gap-2 rounded-xl border border-primary/20 bg-primary/5 px-4 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="font-heading text-base font-semibold text-foreground">
              Estimated fee
            </p>
            <p className="mt-0.5 text-xs leading-5 text-muted-foreground">
              Calculated by the server from exact line subtotals and rounded to
              2 decimal places.
            </p>
          </div>
          <p className="font-heading text-2xl font-bold text-primary tabular-nums">
            {formatBdt(preview.estimatedFee)}
          </p>
        </div>
      </div>

      <footer className="flex flex-col-reverse gap-2 border-t border-border/70 bg-muted/20 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <p className="inline-flex items-center gap-2 text-xs text-muted-foreground">
          <ShieldCheck aria-hidden="true" className="size-4 text-primary" />
          Your request is only submitted when you confirm.
        </p>
        <div className="flex flex-col-reverse gap-2 sm:flex-row">
          <Button
            type="button"
            variant="outline"
            onClick={onClose}
            disabled={isSubmitting || isSubmissionLocked}
          >
            Back to edit
          </Button>
          <Button
            type="button"
            onClick={onConfirm}
            disabled={isSubmitting}
            aria-busy={isSubmitting}
            className="min-w-44 gap-2"
          >
            {isSubmitting ? (
              <LoaderCircle aria-hidden="true" className="animate-spin" />
            ) : (
              <ShieldCheck aria-hidden="true" />
            )}
            {isSubmitting
              ? needsFreshReview
                ? "Refreshing review…"
                : "Submitting request…"
              : needsFreshReview
                ? "Refresh review & pricing"
                : isRetryable
                  ? "Try submitting again"
                  : "Confirm & submit request"}
          </Button>
        </div>
      </footer>
    </dialog>
  );
}
