"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { LoaderCircle, Pencil, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import toast from "react-hot-toast";
import { Button } from "@/components/ui/button";
import type { ServiceArea } from "@/types/service-area";
import {
  MAX_SERVICE_AREA_CITY_OR_DISTRICT_LENGTH,
  MAX_SERVICE_AREA_DESCRIPTION_LENGTH,
  MAX_SERVICE_AREA_NAME_LENGTH,
  updateServiceAreaSchema,
  type ServiceAreaFormValues,
} from "./service-area-schema";
import {
  ServiceAreaField,
  serviceAreaInputClassName,
} from "./service-area-form-field";
import { updateServiceAreaAction } from "./actions";

const getServiceAreaDefaults = (
  area: ServiceArea,
): ServiceAreaFormValues => ({
  name: area.name,
  cityOrDistrict: area.cityOrDistrict,
  description: area.description,
  isActive: area.isActive,
});

export function ServiceAreaEditDialog({
  area,
  triggerLabel = "Edit",
  triggerClassName,
}: {
  area: ServiceArea;
  triggerLabel?: string;
  triggerClassName?: string;
}) {
  const router = useRouter();
  const fieldIdPrefix = useId();
  const nameId = `${fieldIdPrefix}-name`;
  const cityId = `${fieldIdPrefix}-city`;
  const descriptionId = `${fieldIdPrefix}-description`;
  const activeId = `${fieldIdPrefix}-active`;
  const titleId = `${fieldIdPrefix}-title`;
  const dialogDescriptionId = `${fieldIdPrefix}-dialog-description`;
  const dialogRef = useRef<HTMLDialogElement>(null);
  const pendingRef = useRef(false);
  const [isOpen, setIsOpen] = useState(false);
  const {
    register,
    control,
    handleSubmit,
    reset,
    setFocus,
    formState: { errors, isSubmitting },
  } = useForm<ServiceAreaFormValues>({
    resolver: zodResolver(updateServiceAreaSchema),
    mode: "onSubmit",
    reValidateMode: "onChange",
    defaultValues: getServiceAreaDefaults(area),
  });
  const descriptionValue = useWatch({ control, name: "description" });
  const descriptionLength = (descriptionValue ?? "").length;

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (isOpen && !dialog.open) {
      dialog.showModal();
      setFocus("name");
    }
    if (!isOpen && dialog.open) dialog.close();
  }, [isOpen, setFocus]);

  function openDialog() {
    reset(getServiceAreaDefaults(area), { keepFieldsRef: true });
    setIsOpen(true);
  }

  function closeAndReset() {
    if (pendingRef.current) return;
    setIsOpen(false);
    reset(getServiceAreaDefaults(area), { keepFieldsRef: true });
  }

  async function onSubmit(values: ServiceAreaFormValues) {
    if (pendingRef.current) return;
    pendingRef.current = true;

    try {
      const result = await updateServiceAreaAction(area._id, {
        name: values.name.trim(),
        cityOrDistrict: values.cityOrDistrict.trim(),
        description: values.description.trim(),
        isActive: values.isActive,
      });

      if (!result.success) {
        toast.error(result.message);
        return;
      }

      toast.success(result.message || "Collection area updated successfully.");
      setIsOpen(false);
      reset(getServiceAreaDefaults(area), { keepFieldsRef: true });
      router.refresh();
    } catch {
      toast.error("Unable to update the collection area. Please try again.");
    } finally {
      pendingRef.current = false;
    }
  }

  return (
    <>
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={openDialog}
        aria-label={`Edit ${area.name}`}
        className={`gap-2 ${triggerClassName ?? ""}`}
      >
        <Pencil aria-hidden="true" />
        {triggerLabel}
      </Button>

      <dialog
        ref={dialogRef}
        aria-labelledby={titleId}
        aria-describedby={dialogDescriptionId}
        className="m-auto max-h-[min(92dvh,900px)] w-[min(92vw,560px)] overflow-y-auto rounded-2xl border border-border bg-card p-0 text-foreground shadow-2xl backdrop:bg-foreground/35"
        onCancel={(event) => {
          event.preventDefault();
          closeAndReset();
        }}
        onClose={() => setIsOpen(false)}
        onClick={(event) => {
          if (event.target === dialogRef.current) closeAndReset();
        }}
      >
        <form
          onSubmit={(event) => {
            event.preventDefault();
            void handleSubmit(onSubmit)(event);
          }}
          noValidate
        >
          <header className="flex items-start justify-between gap-4 border-b border-border/70 px-5 py-4 sm:px-6">
            <div>
              <h2 id={titleId} className="font-heading text-xl font-bold">
                Edit collection area
              </h2>
              <p
                id={dialogDescriptionId}
                className="mt-1 text-sm text-muted-foreground"
              >
                Update the area name, city or district, description, and
                availability.
              </p>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label="Close edit collection area form"
              onClick={closeAndReset}
              disabled={isSubmitting}
            >
              <X aria-hidden="true" />
            </Button>
          </header>

          <div className="space-y-4 px-5 py-5 sm:px-6">
            <ServiceAreaField
              id={nameId}
              label="Area name"
              error={errors.name?.message}
            >
              <input
                {...register("name")}
                id={nameId}
                type="text"
                autoComplete="off"
                maxLength={MAX_SERVICE_AREA_NAME_LENGTH}
                placeholder="e.g. Dhanmondi"
                disabled={isSubmitting}
                aria-required="true"
                aria-invalid={Boolean(errors.name)}
                aria-describedby={errors.name ? `${nameId}-error` : undefined}
                className={`${serviceAreaInputClassName} mt-1.5`}
              />
            </ServiceAreaField>

            <ServiceAreaField
              id={cityId}
              label="City or district"
              error={errors.cityOrDistrict?.message}
            >
              <input
                {...register("cityOrDistrict")}
                id={cityId}
                type="text"
                autoComplete="off"
                maxLength={MAX_SERVICE_AREA_CITY_OR_DISTRICT_LENGTH}
                placeholder="e.g. Dhaka"
                disabled={isSubmitting}
                aria-required="true"
                aria-invalid={Boolean(errors.cityOrDistrict)}
                aria-describedby={
                  errors.cityOrDistrict ? `${cityId}-error` : undefined
                }
                className={`${serviceAreaInputClassName} mt-1.5`}
              />
            </ServiceAreaField>

            <ServiceAreaField
              id={descriptionId}
              label="Description"
              error={errors.description?.message}
              hint={`Describe the area and any pickup coverage notes. ${descriptionLength}/${MAX_SERVICE_AREA_DESCRIPTION_LENGTH} characters.`}
            >
              <textarea
                {...register("description")}
                id={descriptionId}
                rows={3}
                maxLength={MAX_SERVICE_AREA_DESCRIPTION_LENGTH}
                placeholder="Describe the area and its collection coverage."
                disabled={isSubmitting}
                aria-required="true"
                aria-invalid={Boolean(errors.description)}
                aria-describedby={
                  errors.description
                    ? `${descriptionId}-error`
                    : `${descriptionId}-hint`
                }
                className={`${serviceAreaInputClassName} mt-1.5 min-h-24 resize-y`}
              />
            </ServiceAreaField>

            <Controller
              control={control}
              name="isActive"
              render={({ field }) => (
                <div className="flex items-center justify-between gap-4 rounded-xl border border-border/70 px-4 py-3">
                  <div>
                    <label
                      htmlFor={activeId}
                      className="text-sm font-medium text-foreground"
                    >
                      Active area
                    </label>
                    <p
                      id={`${activeId}-hint`}
                      className="mt-0.5 text-xs text-muted-foreground"
                    >
                      Active areas are available for new collection requests.
                      Inactive areas are hidden from new requests.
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
                    aria-describedby={`${activeId}-hint`}
                    className="size-5 shrink-0 accent-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                  />
                </div>
              )}
            />
          </div>

          <footer className="flex flex-col-reverse gap-2 border-t border-border/70 bg-muted/20 px-5 py-4 sm:flex-row sm:justify-end sm:px-6">
            <Button
              type="button"
              variant="outline"
              onClick={closeAndReset}
              disabled={isSubmitting}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting} className="min-w-36 gap-2">
              {isSubmitting ? (
                <LoaderCircle aria-hidden="true" className="animate-spin" />
              ) : null}
              {isSubmitting ? "Updating…" : "Save changes"}
            </Button>
          </footer>
        </form>
      </dialog>
    </>
  );
}
