"use client";

import { Controller, type Control, type FieldErrors, type UseFormRegister } from "react-hook-form";
import type { PublicServiceArea } from "@/types/service-area";
import { RequestPickupField, requestPickupInputClassName } from "./request-pickup-field";
import {
  ADDITIONAL_INSTRUCTIONS_MAX_LENGTH,
  PICKUP_ADDRESS_MAX_LENGTH,
  TIME_SLOT_OPTIONS,
  formatPickupDate,
} from "./request-pickup-format";
import type { RequestPickupFormValues } from "./request-pickup-schema";

interface RequestPickupPickupStepProps {
  serviceAreas: PublicServiceArea[];
  dateWindow: { minDate: string; maxDate: string } | null;
  unavailableServiceArea: boolean;
  register: UseFormRegister<RequestPickupFormValues>;
  control: Control<RequestPickupFormValues>;
  errors: FieldErrors<RequestPickupFormValues>;
  disabled: boolean;
}

export function RequestPickupPickupStep({
  serviceAreas,
  dateWindow,
  unavailableServiceArea,
  register,
  control,
  errors,
  disabled,
}: RequestPickupPickupStepProps) {
  const availableServiceAreaIds = new Set(
    serviceAreas.map((serviceArea) => serviceArea._id),
  );
  const dateHint = dateWindow
    ? `Available from ${formatPickupDate(dateWindow.minDate)} to ${formatPickupDate(dateWindow.maxDate)} (Asia/Dhaka).`
    : "Choose a date from tomorrow through 30 days ahead (Asia/Dhaka).";

  return (
    <div>
      <div>
        <h2
          id="pickup-step-heading"
          tabIndex={-1}
          className="font-heading text-xl font-bold tracking-tight text-foreground outline-none"
        >
          Pickup details
        </h2>
        <p className="mt-1 text-sm leading-6 text-muted-foreground">
          Tell us where and when our team should collect the waste. Dates and
          time slots follow Asia/Dhaka time.
        </p>
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <div className="lg:col-span-2">
          <RequestPickupField
            id="pickup-service-area"
            label="Collection area"
            error={errors.serviceAreaId?.message}
            hint="Only active collection areas are shown."
          >
            <Controller
              control={control}
              name="serviceAreaId"
              render={({ field }) => (
                <select
                  id="pickup-service-area"
                  autoComplete="address-level2"
                  aria-invalid={
                    Boolean(errors.serviceAreaId) ||
                    unavailableServiceArea
                  }
                  aria-describedby={
                    errors.serviceAreaId
                      ? "pickup-service-area-error"
                      : unavailableServiceArea
                        ? "pickup-service-area-unavailable"
                        : "pickup-service-area-hint"
                  }
                  disabled={disabled}
                  className={`${requestPickupInputClassName} mt-1.5`}
                  ref={field.ref}
                  name={field.name}
                  value={
                    availableServiceAreaIds.has(field.value)
                      ? field.value
                      : ""
                  }
                  onBlur={field.onBlur}
                  onChange={(event) => field.onChange(event.target.value)}
                >
                  <option value="">Choose a collection area</option>
                  {serviceAreas.map((area) => (
                    <option key={area._id} value={area._id}>
                      {area.name} — {area.cityOrDistrict}
                    </option>
                  ))}
                </select>
              )}
            />
          </RequestPickupField>
          {unavailableServiceArea ? (
            <p
              id="pickup-service-area-unavailable"
              role="alert"
              className="mt-1.5 text-xs font-medium text-destructive"
            >
              Your previous collection area is no longer available. Please
              choose another area.
            </p>
          ) : null}
        </div>

        <RequestPickupField
          id="pickup-date"
          label="Preferred pickup date"
          error={errors.preferredPickupDate?.message}
          hint={dateHint}
        >
          <input
            id="pickup-date"
            type="date"
            min={dateWindow?.minDate}
            max={dateWindow?.maxDate}
            aria-invalid={Boolean(errors.preferredPickupDate)}
            aria-describedby={
              errors.preferredPickupDate
                ? "pickup-date-error"
                : "pickup-date-hint"
            }
            disabled={disabled}
            className={`${requestPickupInputClassName} mt-1.5`}
            {...register("preferredPickupDate")}
          />
        </RequestPickupField>

        <fieldset
          className="min-w-0"
          aria-describedby={
            errors.preferredTimeSlot
              ? "pickup-time-slot-error"
              : "pickup-time-slot-hint"
          }
        >
          <legend className="text-sm font-medium text-foreground">
            Preferred time slot{" "}
            <span aria-hidden="true" className="text-destructive">
              *
            </span>
            <span className="sr-only"> (required)</span>
          </legend>
          <Controller
            control={control}
            name="preferredTimeSlot"
            render={({ field }) => (
              <div className="mt-1.5 grid gap-2">
                {TIME_SLOT_OPTIONS.map((option) => {
                  const inputId = `pickup-slot-${option.value.toLowerCase()}`;
                  const isSelected = field.value === option.value;

                  return (
                    <label
                      key={option.value}
                      htmlFor={inputId}
                      className={`flex cursor-pointer items-start gap-3 rounded-xl border px-3 py-2.5 transition-colors focus-within:ring-3 focus-within:ring-ring/30 ${
                        isSelected
                          ? "border-primary bg-primary/5"
                          : "border-border bg-background/50 hover:border-primary/35 hover:bg-muted/25"
                      } ${disabled ? "cursor-not-allowed opacity-60" : ""}`}
                    >
                      <input
                        id={inputId}
                        type="radio"
                        value={option.value}
                        checked={isSelected}
                        disabled={disabled}
                        aria-describedby={
                          errors.preferredTimeSlot
                            ? "pickup-time-slot-error"
                            : "pickup-time-slot-hint"
                        }
                        ref={field.ref}
                        name={field.name}
                        onBlur={field.onBlur}
                        onChange={() => field.onChange(option.value)}
                        className="mt-0.5 size-4 shrink-0 accent-primary"
                      />
                      <span className="min-w-0">
                        <span className="block text-sm font-semibold text-foreground">
                          {option.label}
                        </span>
                        <span className="mt-0.5 block text-xs text-muted-foreground tabular-nums">
                          {option.range}
                        </span>
                      </span>
                    </label>
                  );
                })}
              </div>
            )}
          />
          {errors.preferredTimeSlot ? (
            <p
              id="pickup-time-slot-error"
              role="alert"
              className="mt-1.5 text-xs font-medium text-destructive"
            >
              {errors.preferredTimeSlot.message}
            </p>
          ) : (
            <p
              id="pickup-time-slot-hint"
              className="mt-1.5 text-xs text-muted-foreground"
            >
              Pickup windows are in Asia/Dhaka time.
            </p>
          )}
        </fieldset>

        <div className="lg:col-span-2">
          <RequestPickupField
            id="pickup-address"
            label="Pickup address"
            error={errors.pickupAddress?.message}
            hint={`Include house, road, area landmark, and city. Up to ${PICKUP_ADDRESS_MAX_LENGTH} characters.`}
          >
            <textarea
              id="pickup-address"
              rows={3}
              maxLength={PICKUP_ADDRESS_MAX_LENGTH}
              autoComplete="street-address"
              placeholder="e.g. House 12, Road 5, Dhanmondi, Dhaka"
              aria-invalid={Boolean(errors.pickupAddress)}
              aria-describedby={
                errors.pickupAddress
                  ? "pickup-address-error"
                  : "pickup-address-hint"
              }
              disabled={disabled}
              className={`${requestPickupInputClassName} mt-1.5 min-h-24 resize-y`}
              {...register("pickupAddress")}
            />
          </RequestPickupField>
        </div>

        <div className="lg:col-span-2">
          <RequestPickupField
            id="pickup-instructions"
            label="Additional instructions"
            required={false}
            error={errors.additionalInstructions?.message}
            hint={`Optional. Gate details, entry preferences, or handling notes. Up to ${ADDITIONAL_INSTRUCTIONS_MAX_LENGTH} characters.`}
          >
            <textarea
              id="pickup-instructions"
              rows={3}
              maxLength={ADDITIONAL_INSTRUCTIONS_MAX_LENGTH}
              placeholder="e.g. Call on arrival, gate code, or items packed in bags."
              aria-invalid={Boolean(errors.additionalInstructions)}
              aria-describedby={
                errors.additionalInstructions
                  ? "pickup-instructions-error"
                  : "pickup-instructions-hint"
              }
              disabled={disabled}
              className={`${requestPickupInputClassName} mt-1.5 min-h-24 resize-y`}
              {...register("additionalInstructions")}
            />
          </RequestPickupField>
        </div>
      </div>
    </div>
  );
}
