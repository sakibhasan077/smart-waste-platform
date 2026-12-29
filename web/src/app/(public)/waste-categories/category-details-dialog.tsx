"use client";

import { Eye, X } from "lucide-react";
import Image from "next/image";
import { useEffect, useId, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import type { PublicCategory } from "@/types/category";

const priceFormatter = new Intl.NumberFormat("en-US", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function CategoryDetailsDialog({
  category,
}: {
  category: PublicCategory;
}) {
  const titleId = useId();
  const descriptionId = useId();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (isOpen && !dialog.open) dialog.showModal();
    if (!isOpen && dialog.open) dialog.close();
  }, [isOpen]);

  function closeDialog() {
    setIsOpen(false);
  }

  return (
    <>
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={() => setIsOpen(true)}
        aria-label={`View details for ${category.name}`}
        className="gap-2"
      >
        <Eye aria-hidden="true" />
        View Details
      </Button>

      <dialog
        ref={dialogRef}
        aria-labelledby={titleId}
        aria-describedby={descriptionId}
        className="m-auto max-h-[min(92dvh,900px)] w-[min(92vw,640px)] overflow-y-auto rounded-2xl border border-border bg-card p-0 text-foreground shadow-2xl backdrop:bg-foreground/35"
        onCancel={(event) => {
          event.preventDefault();
          closeDialog();
        }}
        onClose={() => setIsOpen(false)}
        onClick={(event) => {
          if (event.target === dialogRef.current) closeDialog();
        }}
      >
        <header className="flex items-start justify-between gap-4 border-b border-border/70 px-5 py-4 sm:px-6">
          <div>
            <p className="text-xs font-semibold tracking-[0.16em] text-secondary uppercase">
              Category details
            </p>
            <h2 id={titleId} className="mt-1 font-heading text-xl font-bold">
              {category.name}
            </h2>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label="Close category details"
            onClick={closeDialog}
          >
            <X aria-hidden="true" />
          </Button>
        </header>

        <div className="space-y-5 px-5 py-5 sm:px-6">
          <div className="relative aspect-video w-full overflow-hidden rounded-xl border border-border bg-muted">
            <Image
              src={category.image}
              alt=""
              fill
              unoptimized
              sizes="(max-width: 640px) 92vw, 640px"
              className="object-cover"
            />
          </div>

          <div>
            <h3 className="text-sm font-semibold text-foreground">
              Description
            </h3>
            <p
              id={descriptionId}
              className="mt-1 text-sm leading-6 text-muted-foreground"
            >
              {category.description}
            </p>
          </div>

          <div className="rounded-xl border border-border/70 bg-muted/30 px-4 py-3">
            <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
              Price per kg
            </p>
            <p className="mt-1 font-heading text-2xl font-bold text-primary tabular-nums">
              {priceFormatter.format(category.pricePerKg)}
              <span className="ml-1 text-sm font-medium text-muted-foreground">
                / kg
              </span>
            </p>
          </div>
        </div>

        <footer className="flex justify-end border-t border-border/70 bg-muted/20 px-5 py-4 sm:px-6">
          <Button type="button" variant="outline" onClick={closeDialog}>
            Close
          </Button>
        </footer>
      </dialog>
    </>
  );
}
