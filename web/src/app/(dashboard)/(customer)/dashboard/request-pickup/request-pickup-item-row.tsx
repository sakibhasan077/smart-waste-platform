"use client";

import { ImagePlus, Trash2, X } from "lucide-react";
import Image from "next/image";
import { useEffect, useId, useRef, useState } from "react";
import {
  Controller,
  type Control,
  type UseFormRegister,
} from "react-hook-form";
import { Button } from "@/components/ui/button";
import type { PublicCategory } from "@/types/category";
import {
  IMAGE_ACCEPT_ATTRIBUTE,
  ITEM_DESCRIPTION_MAX_LENGTH,
  MAX_IMAGE_SIZE_BYTES,
  MAX_WEIGHT_KG,
  MIN_WEIGHT_KG,
  formatPricePerKg,
} from "./request-pickup-format";
import {
  RequestPickupField,
  requestPickupInputClassName,
} from "./request-pickup-field";
import type { RequestPickupFormValues } from "./request-pickup-schema";

export interface RequestPickupItemRowError {
  categoryId?: string;
  estimatedWeight?: string;
  description?: string;
  image?: string;
}

interface RequestPickupItemRowProps {
  category: PublicCategory;
  index: number;
  register: UseFormRegister<RequestPickupFormValues>;
  control: Control<RequestPickupFormValues>;
  error?: RequestPickupItemRowError;
  disabled: boolean;
  onRemove: () => void;
}

export function RequestPickupItemRow({
  category,
  index,
  register,
  control,
  error,
  disabled,
  onRemove,
}: RequestPickupItemRowProps) {
  const rowId = useId();
  const weightId = `${rowId}-weight`;
  const descriptionId = `${rowId}-description`;
  const imageId = `${rowId}-image`;

  return (
    <article className="rounded-2xl border border-border bg-background/50 p-4 sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          <span className="relative size-12 shrink-0 overflow-hidden rounded-xl border border-border bg-muted">
            <Image
              src={category.image}
              alt=""
              fill
              unoptimized
              sizes="48px"
              className="object-cover"
            />
          </span>
          <div className="min-w-0">
            <h3 className="font-heading text-base font-semibold text-foreground">
              {category.name}
            </h3>
            <p className="mt-0.5 text-sm text-muted-foreground tabular-nums">
              {formatPricePerKg(category.pricePerKg)}{" "}
              <span className="text-muted-foreground">/ kg</span>
            </p>
          </div>
        </div>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={onRemove}
          disabled={disabled}
          aria-label={`Remove ${category.name}`}
          className="shrink-0 text-muted-foreground hover:text-destructive"
        >
          <Trash2 aria-hidden="true" />
          Remove
        </Button>
      </div>

      <div className="mt-4 grid gap-4 sm:grid-cols-[minmax(0,12rem)_minmax(0,1fr)]">
        <RequestPickupField
          id={weightId}
          label="Estimated weight"
          error={error?.estimatedWeight}
          hint={`${MIN_WEIGHT_KG} to ${MAX_WEIGHT_KG} kg, up to 2 decimals.`}
        >
          <div className="relative">
            <input
              id={weightId}
              type="number"
              inputMode="decimal"
              min={MIN_WEIGHT_KG}
              max={MAX_WEIGHT_KG}
              step="0.01"
              placeholder="e.g. 2.5"
              aria-invalid={Boolean(error?.estimatedWeight)}
              aria-describedby={
                error?.estimatedWeight
                  ? `${weightId}-error`
                  : `${weightId}-hint`
              }
              className={`${requestPickupInputClassName} mt-1.5 pr-11 tabular-nums`}
              {...register(`items.${index}.estimatedWeight`, {
                valueAsNumber: true,
              })}
            />
            <span className="pointer-events-none absolute inset-y-0 right-3.5 flex items-center text-sm text-muted-foreground">
              kg
            </span>
          </div>
        </RequestPickupField>

        <RequestPickupField
          id={descriptionId}
          label="Item description"
          required={false}
          error={error?.description}
          hint={`Optional. Up to ${ITEM_DESCRIPTION_MAX_LENGTH} characters.`}
        >
          <textarea
            id={descriptionId}
            rows={2}
            maxLength={ITEM_DESCRIPTION_MAX_LENGTH}
            placeholder="Briefly describe the material, condition, or packaging."
            aria-invalid={Boolean(error?.description)}
            aria-describedby={
              error?.description
                ? `${descriptionId}-error`
                : `${descriptionId}-hint`
            }
            className={`${requestPickupInputClassName} mt-1.5 min-h-20 resize-y`}
            {...register(`items.${index}.description`)}
          />
        </RequestPickupField>
      </div>

      <div className="mt-4">
        <Controller
          control={control}
          name={`items.${index}.image`}
          render={({ field }) => (
            <ItemImagePicker
              id={imageId}
              value={field.value}
              error={error?.image}
              disabled={disabled}
              inputRef={(element) => field.ref(element)}
              onBlur={field.onBlur}
              onChange={(file) => field.onChange(file)}
            />
          )}
        />
      </div>
    </article>
  );
}

function ItemImagePicker({
  id,
  value,
  error,
  disabled,
  inputRef,
  onBlur,
  onChange,
}: {
  id: string;
  value: File | null;
  error?: string;
  disabled: boolean;
  inputRef: (instance: HTMLInputElement | null) => void;
  onBlur: () => void;
  onChange: (file: File | null) => void;
}) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(() =>
    value ? URL.createObjectURL(value) : null,
  );

  useEffect(() => {
    return () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  function selectFile(file: File | null) {
    setPreviewUrl(file ? URL.createObjectURL(file) : null);
    onChange(file);
  }

  return (
    <RequestPickupField
      id={id}
      label="Waste photo"
      required={false}
      error={error}
      hint="Optional. JPEG, PNG, or WebP up to 5 MB. Uploaded when you continue to review."
    >
      <input
        ref={(element) => {
          fileInputRef.current = element;
          inputRef(element);
        }}
        id={id}
        type="file"
        accept={IMAGE_ACCEPT_ATTRIBUTE}
        disabled={disabled}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${id}-error` : `${id}-hint`}
        className="sr-only"
        onBlur={onBlur}
        onChange={(event) => {
          const file = event.target.files?.[0] ?? null;
          if (file) {
            selectFile(file);
          }
          event.target.value = "";
        }}
      />
      <div className="mt-1.5 flex flex-col gap-3 rounded-xl border border-dashed border-border bg-muted/20 p-3 sm:flex-row sm:items-center">
        {previewUrl ? (
          <div className="relative size-16 shrink-0 overflow-hidden rounded-lg border border-border bg-muted">
            <Image
              src={previewUrl}
              alt="Selected waste photo preview"
              fill
              unoptimized
              sizes="64px"
              className="object-cover"
            />
          </div>
        ) : (
          <div
            aria-hidden="true"
            className="flex size-16 shrink-0 items-center justify-center rounded-lg bg-primary/8 text-primary"
          >
            <ImagePlus className="size-6" />
          </div>
        )}
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium text-foreground">
            {value?.name ?? "No photo selected"}
          </p>
          <p className="mt-1 text-xs leading-5 text-muted-foreground">
            Maximum size {MAX_IMAGE_SIZE_BYTES / (1024 * 1024)} MB.
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => fileInputRef.current?.click()}
              disabled={disabled}
            >
              {value ? "Choose another" : "Choose photo"}
            </Button>
            {value ? (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => {
                  selectFile(null);
                  if (fileInputRef.current) {
                    fileInputRef.current.value = "";
                  }
                }}
                disabled={disabled}
              >
                <X aria-hidden="true" />
                Remove
              </Button>
            ) : null}
          </div>
        </div>
      </div>
    </RequestPickupField>
  );
}
