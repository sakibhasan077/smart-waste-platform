"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { LoaderCircle, UserPlus, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import toast from "react-hot-toast";
import { Button } from "@/components/ui/button";
import {
  createOperatorSchema,
  type CreateOperatorFormValues,
} from "./operator-schema";
import {
  OperatorField,
  OperatorPasswordInput,
  operatorInputClassName,
} from "./operator-form-field";
import { createOperatorAction } from "./actions";

const defaultValues: CreateOperatorFormValues = {
  name: "",
  email: "",
  phoneNumber: "",
  password: "",
};

export function OperatorCreateDialog() {
  const router = useRouter();
  const fieldIdPrefix = useId();
  const nameId = `${fieldIdPrefix}-name`;
  const emailId = `${fieldIdPrefix}-email`;
  const phoneId = `${fieldIdPrefix}-phone`;
  const passwordId = `${fieldIdPrefix}-password`;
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
  } = useForm<CreateOperatorFormValues>({
    resolver: zodResolver(createOperatorSchema),
    mode: "onSubmit",
    reValidateMode: "onChange",
    defaultValues,
  });

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (isOpen && !dialog.open) dialog.showModal();
    if (!isOpen && dialog.open) dialog.close();
  }, [isOpen]);

  function openDialog() {
    reset(defaultValues, { keepFieldsRef: true });
    setIsOpen(true);
  }

  function closeAndReset() {
    if (pendingRef.current) return;
    setIsOpen(false);
    reset(defaultValues, { keepFieldsRef: true });
  }

  async function onSubmit(values: CreateOperatorFormValues) {
    if (pendingRef.current) return;
    pendingRef.current = true;

    try {
      const result = await createOperatorAction({
        name: values.name.trim(),
        email: values.email.trim().toLowerCase(),
        phoneNumber: values.phoneNumber.trim(),
        password: values.password,
      });

      if (!result.success) {
        toast.error(result.message);
        return;
      }

      toast.success(result.message || "Operator created successfully.");
      setIsOpen(false);
      reset(defaultValues, { keepFieldsRef: true });
      router.refresh();
    } catch {
      toast.error("Unable to create the Operator. Please try again.");
    } finally {
      pendingRef.current = false;
    }
  }

  return (
    <>
      <Button type="button" onClick={openDialog} className="h-10 gap-2 px-4">
        <UserPlus aria-hidden="true" />
        Create Operator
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
                Create Operator
              </h2>
              <p id={descriptionId} className="mt-1 text-sm text-muted-foreground">
                Create a new active Operator account with a password.
              </p>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label="Close create Operator form"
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

            <OperatorField id={emailId} label="Email" error={errors.email?.message}>
              <input
                {...register("email")}
                id={emailId}
                type="email"
                autoComplete="off"
                placeholder="operator@example.com"
                disabled={isSubmitting}
                aria-invalid={Boolean(errors.email)}
                aria-describedby={errors.email ? `${emailId}-error` : undefined}
                className={`${operatorInputClassName} mt-1.5`}
              />
            </OperatorField>

            <OperatorField
              id={phoneId}
              label="Phone Number"
              error={errors.phoneNumber?.message}
              hint="Use a Bangladesh number, for example 01XXXXXXXXX."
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

            <OperatorField
              id={passwordId}
              label="Initial Password"
              error={errors.password?.message}
              hint="Use 8 to 128 characters. Share this password securely with the Operator."
            >
              <OperatorPasswordInput
                id={passwordId}
                label="Initial password"
                error={errors.password?.message}
                hint="Use 8 to 128 characters. Share this password securely with the Operator."
                registration={register("password")}
                disabled={isSubmitting}
                placeholder="Create an initial password"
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
              {isSubmitting ? "Creating…" : "Create Operator"}
            </Button>
          </footer>
        </form>
      </dialog>
    </>
  );
}
