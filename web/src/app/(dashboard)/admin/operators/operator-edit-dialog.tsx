"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { LoaderCircle, Pencil, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import toast from "react-hot-toast";
import { Button } from "@/components/ui/button";
import type { Operator } from "@/types/operator";
import {
  updateOperatorSchema,
  type UpdateOperatorFormValues,
} from "./operator-schema";
import {
  OperatorField,
  operatorInputClassName,
} from "./operator-form-field";
import { updateOperatorAction } from "./actions";

const getOperatorDefaults = (operator: Operator): UpdateOperatorFormValues => ({
  name: operator.name,
  phoneNumber: operator.phoneNumber ?? "",
});

export function OperatorEditDialog({
  operator,
  triggerLabel = "Edit",
  triggerClassName,
}: {
  operator: Operator;
  triggerLabel?: string;
  triggerClassName?: string;
}) {
  const router = useRouter();
  const fieldIdPrefix = useId();
  const nameId = `${fieldIdPrefix}-name`;
  const phoneId = `${fieldIdPrefix}-phone`;
  const emailId = `${fieldIdPrefix}-email`;
  const titleId = `${fieldIdPrefix}-title`;
  const descriptionId = `${fieldIdPrefix}-description`;
  const dialogRef = useRef<HTMLDialogElement>(null);
  const pendingRef = useRef(false);
  const [isOpen, setIsOpen] = useState(false);
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<UpdateOperatorFormValues>({
    resolver: zodResolver(updateOperatorSchema),
    mode: "onSubmit",
    reValidateMode: "onChange",
    defaultValues: getOperatorDefaults(operator),
  });

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (isOpen && !dialog.open) dialog.showModal();
    if (!isOpen && dialog.open) dialog.close();
  }, [isOpen]);

  function openDialog() {
    reset(getOperatorDefaults(operator), { keepFieldsRef: true });
    setIsOpen(true);
  }

  function closeAndReset() {
    if (pendingRef.current) return;
    setIsOpen(false);
    reset(getOperatorDefaults(operator), { keepFieldsRef: true });
  }

  async function onSubmit(values: UpdateOperatorFormValues) {
    if (pendingRef.current) return;
    pendingRef.current = true;

    try {
      const result = await updateOperatorAction(operator.id, {
        name: values.name.trim(),
        phoneNumber: values.phoneNumber.trim(),
      });

      if (!result.success) {
        toast.error(result.message);
        return;
      }

      toast.success(result.message || "Operator updated successfully.");
      setIsOpen(false);
      reset(getOperatorDefaults(operator), { keepFieldsRef: true });
      router.refresh();
    } catch {
      toast.error("Unable to update the Operator. Please try again.");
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
        aria-label={`Edit ${operator.name}`}
        className={`gap-2 ${triggerClassName ?? ""}`}
      >
        <Pencil aria-hidden="true" />
        {triggerLabel}
      </Button>

      <dialog
        ref={dialogRef}
        aria-labelledby={titleId}
        aria-describedby={descriptionId}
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
                Edit Operator
              </h2>
              <p id={descriptionId} className="mt-1 text-sm text-muted-foreground">
                Update the Operator&apos;s full name and phone number.
              </p>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label="Close edit Operator form"
              onClick={closeAndReset}
              disabled={isSubmitting}
            >
              <X aria-hidden="true" />
            </Button>
          </header>

          <div className="space-y-4 px-5 py-5 sm:px-6">
            <OperatorField id={nameId} label="Full Name" error={errors.name?.message}>
              <input
                {...register("name")}
                id={nameId}
                type="text"
                autoComplete="off"
                placeholder="Enter the Operator's full name"
                disabled={isSubmitting}
                aria-invalid={Boolean(errors.name)}
                aria-describedby={errors.name ? `${nameId}-error` : undefined}
                className={`${operatorInputClassName} mt-1.5`}
              />
            </OperatorField>

            <OperatorField
              id={emailId}
              label="Email"
              required={false}
              labelSuffix="read-only"
              hint="Email is read-only and cannot be changed here."
            >
              <input
                id={emailId}
                type="email"
                value={operator.email}
                readOnly
                aria-readonly="true"
                aria-describedby={`${emailId}-hint`}
                className={`${operatorInputClassName} mt-1.5`}
              />
            </OperatorField>

            <OperatorField
              id={phoneId}
              label="Phone Number"
              error={errors.phoneNumber?.message}
              hint={
                operator.phoneNumber
                  ? "Use a Bangladesh number, for example 01XXXXXXXXX."
                  : "No phone number is currently recorded. Enter one to update this Operator."
              }
            >
              <input
                {...register("phoneNumber")}
                id={phoneId}
                type="tel"
                autoComplete="off"
                placeholder="01XXXXXXXXX"
                disabled={isSubmitting}
                aria-invalid={Boolean(errors.phoneNumber)}
                aria-describedby={
                  errors.phoneNumber ? `${phoneId}-error` : `${phoneId}-hint`
                }
                className={`${operatorInputClassName} mt-1.5`}
              />
            </OperatorField>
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
