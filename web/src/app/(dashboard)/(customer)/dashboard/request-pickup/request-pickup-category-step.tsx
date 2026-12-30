"use client";

import { Check, Recycle } from "lucide-react";
import Image from "next/image";
import type { PublicCategory } from "@/types/category";
import {
  MAX_CATEGORIES_PER_REQUEST,
  formatPricePerKg,
} from "./request-pickup-format";

interface RequestPickupCategoryStepProps {
  categories: PublicCategory[];
  selectedCategoryIds: readonly string[];
  disabled: boolean;
  error?: string;
  onToggle: (categoryId: string) => void;
}

export function RequestPickupCategoryStep({
  categories,
  selectedCategoryIds,
  disabled,
  error,
  onToggle,
}: RequestPickupCategoryStepProps) {
  const selectedIds = new Set(selectedCategoryIds);
  const selectedCount = selectedIds.size;
  const maxReached = selectedCount >= MAX_CATEGORIES_PER_REQUEST;

  return (
    <div>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2
            id="pickup-step-heading"
            tabIndex={-1}
            className="font-heading text-xl font-bold tracking-tight text-foreground outline-none"
          >
            Select waste categories
          </h2>
          <p className="mt-1 text-sm leading-6 text-muted-foreground">
            Choose the materials you want collected. You can add up to{" "}
            {MAX_CATEGORIES_PER_REQUEST} categories in one request.
          </p>
        </div>
        <p
          aria-live="polite"
          className={`inline-flex w-fit shrink-0 items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold ${
            selectedCount > 0
              ? "border-primary/20 bg-primary/8 text-primary"
              : "border-border bg-muted/40 text-muted-foreground"
          }`}
        >
          <Recycle aria-hidden="true" className="size-3.5" />
          {selectedCount} of {MAX_CATEGORIES_PER_REQUEST} selected
        </p>
      </div>

      {maxReached ? (
        <p className="mt-4 rounded-xl border border-warning/25 bg-warning/8 px-4 py-3 text-sm leading-6 text-foreground">
          You have reached the {MAX_CATEGORIES_PER_REQUEST}-category limit.
          Remove a category before adding another.
        </p>
      ) : null}

      {error ? (
        <p
          id="pickup-categories-error"
          role="alert"
          className="mt-4 rounded-xl border border-destructive/25 bg-destructive/5 px-4 py-3 text-sm font-medium text-destructive"
        >
          {error}
        </p>
      ) : null}

      <fieldset
        className="mt-5"
        aria-describedby={error ? "pickup-categories-error" : undefined}
      >
        <legend className="sr-only">Available waste categories</legend>
        <div className="grid gap-3 md:grid-cols-2">
          {categories.map((category) => {
            const isSelected = selectedIds.has(category._id);
            const isDisabled = disabled || (!isSelected && maxReached);

            return (
              <label
                key={category._id}
                className={`group relative flex gap-3 rounded-2xl border p-4 transition-colors focus-within:ring-3 focus-within:ring-ring/30 ${
                  isSelected
                    ? "border-primary bg-primary/5 shadow-sm shadow-primary/5"
                    : "border-border bg-background/50 hover:border-primary/35 hover:bg-muted/25"
                } ${isDisabled ? "cursor-not-allowed opacity-60" : "cursor-pointer"}`}
              >
                <input
                  type="checkbox"
                  className="sr-only"
                  checked={isSelected}
                  disabled={isDisabled}
                  onChange={() => onToggle(category._id)}
                />
                <span className="relative size-16 shrink-0 overflow-hidden rounded-xl border border-border bg-muted">
                  <Image
                    src={category.image}
                    alt=""
                    fill
                    unoptimized
                    sizes="64px"
                    className="object-cover"
                  />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-start justify-between gap-3">
                    <span className="font-heading text-base font-semibold text-foreground">
                      {category.name}
                    </span>
                    <span
                      aria-hidden="true"
                      className={`flex size-5 shrink-0 items-center justify-center rounded-md border transition-colors ${
                        isSelected
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-border bg-background text-transparent"
                      }`}
                    >
                      <Check className="size-3.5" strokeWidth={3} />
                    </span>
                  </span>
                  <span className="mt-1 line-clamp-2 block text-sm leading-5 text-muted-foreground">
                    {category.description}
                  </span>
                  <span className="mt-2 block text-sm font-semibold text-primary tabular-nums">
                    {formatPricePerKg(category.pricePerKg)}
                    <span className="font-normal text-muted-foreground"> / kg</span>
                  </span>
                </span>
              </label>
            );
          })}
        </div>
      </fieldset>
    </div>
  );
}
