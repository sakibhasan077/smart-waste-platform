"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { LoaderCircle, Pencil, X } from "lucide-react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import toast from "react-hot-toast";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import type { Category } from "@/types/category";
import { updateCategoryAction } from "./actions";

const maxImageSize = 5 * 1024 * 1024;
const allowedImageTypes = ["image/jpeg", "image/png", "image/webp"];

const categoryEditSchema = z.object({
  name: z.string().trim().min(1, "Enter a category name."),
  description: z.string().trim().min(1, "Enter a description."),
  pricePerKg: z.number().finite("Enter a valid price.").positive("Price must be greater than zero."),
  isActive: z.boolean(),
  image: z
    .instanceof(File)
    .nullable()
    .refine(
      (file) => file === null || allowedImageTypes.includes(file.type),
      "Use a JPEG, PNG, or WebP image.",
    )
    .refine((file) => file === null || file.size > 0, "Choose a non-empty image.")
    .refine((file) => file === null || file.size <= maxImageSize, "Image must be 5 MB or smaller."),
});

type CategoryEditFormInput = z.input<typeof categoryEditSchema>;
type CategoryEditFormValues = z.output<typeof categoryEditSchema>;

const getCategoryDefaults = (category: Category): CategoryEditFormInput => ({
  name: category.name,
  description: category.description,
  pricePerKg: category.pricePerKg,
  isActive: category.isActive,
  image: null,
});

export function CategoryEditDialog({ category }: { category: Category }) {
  const router = useRouter();
  const fieldIdPrefix = useId();
  const nameId = `${fieldIdPrefix}-name`;
  const descriptionId = `${fieldIdPrefix}-description`;
  const priceId = `${fieldIdPrefix}-price`;
  const imageId = `${fieldIdPrefix}-image`;
  const activeId = `${fieldIdPrefix}-active`;
  const titleId = `${fieldIdPrefix}-title`;
  const descriptionHelpId = `${fieldIdPrefix}-dialog-description`;
  const dialogRef = useRef<HTMLDialogElement>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [selectedPreviewUrl, setSelectedPreviewUrl] = useState<string | null>(null);
  const {
    register,
    control,
    handleSubmit,
    reset,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<CategoryEditFormInput, unknown, CategoryEditFormValues>({
    resolver: zodResolver(categoryEditSchema),
    mode: "onSubmit",
    reValidateMode: "onChange",
    defaultValues: getCategoryDefaults(category),
  });
  const selectedImage = useWatch({ control, name: "image" });
  const previewUrl = selectedPreviewUrl ?? category.image;

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (isOpen && !dialog.open) dialog.showModal();
    if (!isOpen && dialog.open) dialog.close();
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen && imageInputRef.current) imageInputRef.current.value = "";
  }, [isOpen]);

  useEffect(() => () => {
    if (selectedPreviewUrl) URL.revokeObjectURL(selectedPreviewUrl);
  }, [selectedPreviewUrl]);

  function openDialog() {
    reset(getCategoryDefaults(category), { keepFieldsRef: true });
    setSelectedPreviewUrl(null);
    if (imageInputRef.current) imageInputRef.current.value = "";
    setIsOpen(true);
  }

  function closeAndReset() {
    setIsOpen(false);
    setSelectedPreviewUrl(null);
    reset(getCategoryDefaults(category), { keepFieldsRef: true });
  }

  async function onSubmit(values: CategoryEditFormValues) {
    const formData = new FormData();
    formData.append("name", values.name.trim());
    formData.append("description", values.description.trim());
    formData.append("pricePerKg", String(values.pricePerKg));
    formData.append("isActive", String(values.isActive));
    if (values.image) {
      formData.append("image", values.image, values.image.name);
    }

    try {
      const result = await updateCategoryAction(category._id, formData);
      if (!result.success) {
        toast.error(result.message);
        return;
      }

      toast.success("Category updated successfully.");
      closeAndReset();
      router.refresh();
    } catch {
      toast.error("Unable to update the category. Please try again.");
    }
  }

  return (
    <>
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={openDialog}
        aria-label={`Edit ${category.name}`}
        className="gap-2"
      >
        <Pencil aria-hidden="true" />
        Edit
      </Button>

      <dialog
        ref={dialogRef}
        aria-labelledby={titleId}
        aria-describedby={descriptionHelpId}
        className="m-auto max-h-[min(92dvh,900px)] w-[min(92vw,640px)] overflow-y-auto rounded-2xl border border-border bg-card p-0 text-foreground shadow-2xl backdrop:bg-foreground/35"
        onCancel={(event) => {
          event.preventDefault();
          closeAndReset();
        }}
        onClose={() => setIsOpen(false)}
        onClick={(event) => {
          if (event.target === dialogRef.current) closeAndReset();
        }}
      >
        <form onSubmit={handleSubmit(onSubmit)} noValidate>
          <header className="flex items-start justify-between gap-4 border-b border-border/70 px-5 py-4 sm:px-6">
            <div>
              <h2 id={titleId} className="font-heading text-xl font-bold">
                Edit Category
              </h2>
              <p id={descriptionHelpId} className="mt-1 text-sm text-muted-foreground">
                Update category details, pricing, availability, or image.
              </p>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label="Close edit category form"
              onClick={closeAndReset}
              disabled={isSubmitting}
            >
              <X aria-hidden="true" />
            </Button>
          </header>

          <div className="space-y-4 px-5 py-5 sm:px-6">
            <Field id={nameId} label="Category name" error={errors.name?.message}>
              <input
                {...register("name")}
                id={nameId}
                autoComplete="off"
                aria-invalid={Boolean(errors.name)}
                aria-describedby={errors.name ? `${nameId}-error` : undefined}
                className={inputClassName}
                placeholder="e.g. Mixed paper"
                disabled={isSubmitting}
              />
            </Field>

            <Field id={descriptionId} label="Description" error={errors.description?.message}>
              <textarea
                {...register("description")}
                id={descriptionId}
                rows={3}
                aria-invalid={Boolean(errors.description)}
                aria-describedby={errors.description ? `${descriptionId}-error` : undefined}
                className={`${inputClassName} min-h-24 resize-y`}
                placeholder="Describe the materials accepted in this category."
                disabled={isSubmitting}
              />
            </Field>

            <Field id={priceId} label="Price per kg" error={errors.pricePerKg?.message}>
              <div className="relative">
                <input
                  {...register("pricePerKg", { valueAsNumber: true })}
                  id={priceId}
                  type="number"
                  min="0.01"
                  step="any"
                  inputMode="decimal"
                  aria-invalid={Boolean(errors.pricePerKg)}
                  aria-describedby={errors.pricePerKg ? `${priceId}-error` : `${priceId}-help`}
                  className={`${inputClassName} pr-12`}
                  placeholder="0.00"
                  disabled={isSubmitting}
                />
                <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-sm text-muted-foreground">
                  / kg
                </span>
              </div>
              {!errors.pricePerKg ? (
                <p id={`${priceId}-help`} className="mt-1 text-xs text-muted-foreground">
                  Enter a positive amount.
                </p>
              ) : null}
            </Field>

            <Controller
              control={control}
              name="image"
              render={({ field }) => (
                <Field id={imageId} label="Category image" error={errors.image?.message} required={false}>
                  <input
                    ref={(element) => {
                      field.ref(element);
                      imageInputRef.current = element;
                    }}
                    id={imageId}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    aria-invalid={Boolean(errors.image)}
                    aria-describedby={errors.image ? `${imageId}-error` : `${imageId}-help`}
                    className="sr-only"
                    disabled={isSubmitting}
                    onBlur={field.onBlur}
                    onChange={(event) => {
                      const file = event.target.files?.[0] ?? null;
                      field.onChange(file);
                      setSelectedPreviewUrl(file ? URL.createObjectURL(file) : null);
                    }}
                  />
                  <div className="flex flex-col gap-3 rounded-xl border border-dashed border-border bg-muted/20 p-3 sm:flex-row sm:items-center">
                    <div className="relative size-20 shrink-0 overflow-hidden rounded-lg border border-border bg-muted">
                      <Image
                        src={previewUrl}
                        alt={selectedImage ? "Selected replacement category preview" : "Current category preview"}
                        fill
                        unoptimized
                        sizes="80px"
                        className="object-cover"
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-foreground">
                        {selectedImage ? selectedImage.name : "Current image"}
                      </p>
                      <p id={`${imageId}-help`} className="mt-1 text-xs leading-5 text-muted-foreground">
                        JPEG, PNG, or WebP. Maximum size 5 MB. Leave unchanged to keep the current image.
                      </p>
                      <div className="mt-3 flex flex-wrap gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => imageInputRef.current?.click()}
                          disabled={isSubmitting}
                        >
                          {selectedImage ? "Choose another" : "Choose replacement"}
                        </Button>
                        {selectedImage ? (
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => {
                              setValue("image", null, { shouldDirty: true, shouldValidate: true });
                              setSelectedPreviewUrl(null);
                              if (imageInputRef.current) imageInputRef.current.value = "";
                            }}
                            disabled={isSubmitting}
                          >
                            Remove
                          </Button>
                        ) : null}
                      </div>
                    </div>
                  </div>
                </Field>
              )}
            />

            <Controller
              control={control}
              name="isActive"
              render={({ field }) => (
                <div className="flex items-center justify-between gap-4 rounded-xl border border-border/70 px-4 py-3">
                  <div>
                    <label htmlFor={activeId} className="text-sm font-medium text-foreground">
                      Active category
                    </label>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      Inactive categories are hidden from new customer requests.
                    </p>
                  </div>
                  <input
                    id={activeId}
                    type="checkbox"
                    checked={field.value}
                    onChange={(event) => field.onChange(event.target.checked)}
                    onBlur={field.onBlur}
                    ref={field.ref}
                    disabled={isSubmitting}
                    className="size-5 accent-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                  />
                </div>
              )}
            />
          </div>

          <footer className="flex flex-col-reverse gap-2 border-t border-border/70 bg-muted/20 px-5 py-4 sm:flex-row sm:justify-end sm:px-6">
            <Button type="button" variant="outline" onClick={closeAndReset} disabled={isSubmitting}>
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting} className="min-w-36 gap-2">
              {isSubmitting ? <LoaderCircle aria-hidden="true" className="animate-spin" /> : null}
              {isSubmitting ? "Updating…" : "Save changes"}
            </Button>
          </footer>
        </form>
      </dialog>
    </>
  );
}

const inputClassName =
  "mt-1.5 min-h-11 w-full rounded-xl border border-input bg-background px-3.5 py-2.5 text-sm text-foreground outline-none transition focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/30 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/15 disabled:cursor-not-allowed disabled:opacity-60";

function Field({
  id,
  label,
  error,
  required = true,
  children,
}: {
  id: string;
  label: string;
  error?: string;
  required?: boolean;
  children: ReactNode;
}) {
  return (
    <div>
      <label htmlFor={id} className="text-sm font-medium text-foreground">
        {label}{" "}
        {required ? (
          <span aria-hidden="true" className="text-destructive">*</span>
        ) : (
          <span className="text-xs font-normal text-muted-foreground">(optional)</span>
        )}
      </label>
      {children}
      {error ? (
        <p id={`${id}-error`} role="alert" className="mt-1.5 text-xs font-medium text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  );
}
