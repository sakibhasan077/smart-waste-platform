"use client";

import { CheckCircle2, ClipboardPlus } from "lucide-react";
import Image from "next/image";
import { useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import type { CollectionRequest } from "@/types/collection-request";
import {
  PAYMENT_STATUS_LABELS,
  REQUEST_STATUS_LABELS,
  formatBdt,
  formatLineSubtotal,
  formatPickupDate,
  getTimeSlotLabel,
  getTimeSlotOption,
} from "./request-pickup-format";

interface RequestPickupSuccessProps {
  request: CollectionRequest;
  onStartAnother: () => void;
}

export function RequestPickupSuccess({
  request,
  onStartAnother,
}: RequestPickupSuccessProps) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  const slotOption = getTimeSlotOption(request.preferredTimeSlot);

  useEffect(() => {
    headingRef.current?.focus();
  }, []);

  return (
    <section
      aria-labelledby="request-success-heading"
      className="mx-auto max-w-4xl space-y-6"
    >
      <div className="rounded-2xl border border-primary/20 bg-card p-5 shadow-sm shadow-foreground/5 sm:p-8">
        <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-start">
          <div className="flex items-start gap-3">
            <span
              aria-hidden="true"
              className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-primary"
            >
              <CheckCircle2 className="size-6" />
            </span>
            <div>
              <p className="text-xs font-semibold tracking-[0.16em] text-secondary uppercase">
                Request submitted
              </p>
              <h1
                id="request-success-heading"
                ref={headingRef}
                tabIndex={-1}
                className="mt-2 font-heading text-2xl font-bold tracking-tight text-foreground outline-none"
              >
                Your pickup request is confirmed
              </h1>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">
                Keep your request number handy. The EcoCycle team will review
                your request shortly.
              </p>
            </div>
          </div>
          <div className="w-full rounded-xl border border-primary/20 bg-primary/5 px-4 py-3 sm:w-auto">
            <p className="text-xs font-semibold tracking-wide text-secondary uppercase">
              Request number
            </p>
            <p className="mt-1 font-heading text-xl font-bold tracking-tight text-primary tabular-nums">
              {request.requestNumber}
            </p>
          </div>
        </div>

        <dl className="mt-6 grid gap-4 border-t border-border/70 pt-6 sm:grid-cols-2">
          <div>
            <dt className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
              Request status
            </dt>
            <dd className="mt-1 text-sm font-medium text-foreground">
              {REQUEST_STATUS_LABELS[request.requestStatus] ?? request.requestStatus}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
              Payment status
            </dt>
            <dd className="mt-1 text-sm font-medium text-foreground">
              {PAYMENT_STATUS_LABELS[request.paymentStatus] ?? request.paymentStatus}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
              Collection area
            </dt>
            <dd className="mt-1 text-sm font-medium text-foreground">
              {request.serviceAreaSnapshot.name}
              <span className="block text-xs font-normal text-muted-foreground">
                {request.serviceAreaSnapshot.cityOrDistrict}
              </span>
            </dd>
          </div>
          <div>
            <dt className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
              Preferred pickup
            </dt>
            <dd className="mt-1 text-sm font-medium text-foreground">
              {formatPickupDate(request.preferredPickupDate)}
              <span className="block text-xs font-normal text-muted-foreground">
                {getTimeSlotLabel(request.preferredTimeSlot)}
                {slotOption ? ` · ${slotOption.range}` : ""}
              </span>
            </dd>
          </div>
          <div className="sm:col-span-2">
            <dt className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
              Pickup address
            </dt>
            <dd className="mt-1 text-sm leading-6 break-words whitespace-pre-line text-foreground">
              {request.pickupAddress}
            </dd>
          </div>
          {request.additionalInstructions ? (
            <div className="sm:col-span-2">
              <dt className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                Additional instructions
              </dt>
              <dd className="mt-1 text-sm leading-6 break-words whitespace-pre-line text-muted-foreground">
                {request.additionalInstructions}
              </dd>
            </div>
          ) : null}
        </dl>

        <div className="mt-6 border-t border-border/70 pt-6">
          <h2 className="font-heading text-base font-semibold text-foreground">
            Waste items ({request.items.length})
          </h2>
          <ul className="mt-3 divide-y divide-border/70 rounded-xl border border-border bg-background/50">
            {request.items.map((item) => (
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

          <div className="mt-4 flex flex-col gap-2 rounded-xl border border-primary/20 bg-primary/5 px-4 py-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="font-heading text-base font-semibold text-foreground">
                Estimated fee
              </p>
              <p className="mt-0.5 text-xs leading-5 text-muted-foreground">
                Server-calculated from the submitted weights and current
                category prices.
              </p>
            </div>
            <p className="font-heading text-2xl font-bold text-primary tabular-nums">
              {formatBdt(request.estimatedFee)}
            </p>
          </div>
        </div>

        <div className="mt-6 flex flex-col gap-3 border-t border-border/70 pt-6 sm:flex-row">
          <Button
            type="button"
            onClick={onStartAnother}
            className="h-11 gap-2 rounded-xl px-5"
          >
            <ClipboardPlus aria-hidden="true" />
            Submit another request
          </Button>
        </div>
      </div>
    </section>
  );
}
