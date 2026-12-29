"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowRightLeft, Info, LoaderCircle, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import toast from "react-hot-toast";
import { Button } from "@/components/ui/button";
import {
  convertCustomerSchema,
  type ConvertCustomerFormValues,
} from "./operator-schema";
import {
  OperatorField,
  OperatorPasswordInput,
  operatorInputClassName,
} from "./operator-form-field";
import { convertCustomerAction } from "./actions";

const defaultValues: ConvertCustomerFormValues = {
  userId: "",
  name: "",
  phoneNumber: "",
  password: "",
  confirmed: false,
};

export function OperatorConvertDialog() {
  const router = useRouter();
  const fieldIdPrefix = useId();
  const userIdId = `${fieldIdPrefix}-user-id`;
  const nameId = `${fieldIdPrefix}-name`;
  const phoneId = `${fieldIdPrefix}-phone`;
  const passwordId = `${fieldIdPrefix}-password`;
  const confirmedId = `${fieldIdPrefix}-confirmed`;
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
  } = useForm<ConvertCustomerFormValues>({
    resolver: zodResolver(convertCustomerSchema),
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

  async function onSubmit(values: ConvertCustomerFormValues) {
    if (pendingRef.current) return;
    pendingRef.current = true;

    try {
      const result = await convertCustomerAction({
        userId: values.userId.trim(),
        name: values.name.trim(),
        phoneNumber: values.phoneNumber.trim(),
        password: values.password,
      });

      if (!result.success) {
        toast.error(result.message);
        return;
      }

      toast.success(
        result.message || "Customer converted to Operator successfully.",
      );
      setIsOpen(false);
      reset(defaultValues, { keepFieldsRef: true });
      router.refresh();
    } catch {
      toast.error("Unable to convert the Customer. Please try again.");
    } finally {
      pendingRef.current = false;
    }
  }

  return (
    <>
      <Button
        type="button"
        variant="outline"
        onClick={openDialog}
        className="h-10 gap-2 px-4"
      >
        <ArrowRightLeft aria-hidden="true" />
        Convert Customer
      </Button>

      <dialog
        ref={dialogRef}
        aria-labelledby={titleId}
        aria-describedby={descriptionId}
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
                Convert Customer to Operator
              </h2>
              <p id={descriptionId} className="mt-1 text-sm text-muted-foreground">
                Promote an existing Customer account without creating a new user.
              </p>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label="Close conversion form"
              onClick={closeAndReset}
              disabled={isSubmitting}
            >
              <X aria-hidden="true" />
            </Button>
          </header>

          <div className="space-y-5 px-5 py-5 sm:px-6">
            <section className="rounded-xl border border-primary/15 bg-primary/4.5 px-4 py-3.5">
              <h3 className="flex items-center gap-2 text-sm font-semibold text-foreground">
                <Info aria-hidden="true" className="size-4 text-primary" />
                How conversion works
              </h3>
              <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm leading-6 text-muted-foreground">
                <li>
                  The existing Customer account is updated in place. No new user is created and
                  the existing user ID is preserved.
                </li>
                <li>
                  Google sign-in stays connected to the same account, and the Customer can also
                  sign in with the password you set here.
                </li>
                <li>
                  All existing sessions are revoked after conversion. The user must sign in
                  again.
                </li>
                <li>
                  A banned Customer remains banned after conversion.
                </li>
              </ul>
            </section>

            <section className="rounded-xl border border-border/70 bg-muted/25 px-4 py-3.5">
              <h3 className="text-sm font-semibold text-foreground">
                Finding the Customer user ID
              </h3>
              <p className="mt-1 text-sm leading-6 text-muted-foreground">
                Copy the Customer&apos;s user ID from their existing Better Auth user record in
                MongoDB (the record&apos;s{" "}
                <code className="rounded bg-card px-1 py-0.5 text-xs text-foreground">_id</code>
                ). No Customer search endpoint is available, so the ID must be looked up from
                the existing account record.
              </p>
            </section>

            <div className="space-y-4">
              <OperatorField
                id={userIdId}
                label="Customer user ID"
                error={errors.userId?.message}
                hint="Use the existing Customer's user ID, not the Operator or Admin account ID."
              >
                <input
                  {...register("userId")}
                  id={userIdId}
                  type="text"
                  autoComplete="off"
                  spellCheck={false}
                  placeholder="Enter the existing Customer user ID"
                  disabled={isSubmitting}
                  aria-invalid={Boolean(errors.userId)}
                  aria-describedby={
                    errors.userId ? `${userIdId}-error` : `${userIdId}-hint`
                  }
                  className={`${operatorInputClassName} mt-1.5`}
                />
              </OperatorField>

              <OperatorField id={nameId} label="New full name" error={errors.name?.message}>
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
                label="Admin-provided password"
                error={errors.password?.message}
                hint="Use 8 to 128 characters. This replaces the account's credential password."
              >
                <OperatorPasswordInput
                  id={passwordId}
                  label="Admin-provided password"
                  error={errors.password?.message}
                  hint="Use 8 to 128 characters. This replaces the account's credential password."
                  registration={register("password")}
                  disabled={isSubmitting}
                  placeholder="Create the Operator's password"
                />
              </OperatorField>
            </div>

            <div>
              <label
                htmlFor={confirmedId}
                className="flex cursor-pointer items-start gap-2.5 text-sm leading-5 text-muted-foreground"
              >
                <input
                  {...register("confirmed")}
                  id={confirmedId}
                  type="checkbox"
                  disabled={isSubmitting}
                  aria-invalid={Boolean(errors.confirmed)}
                  aria-describedby={
                    errors.confirmed ? `${confirmedId}-error` : undefined
                  }
                  className="mt-0.5 size-4 shrink-0 cursor-pointer rounded border-border accent-primary focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 disabled:cursor-not-allowed"
                />
                <span>
                  I understand this updates the existing Customer account, revokes all active
                  sessions, and preserves any ban.
                  <span aria-hidden="true" className="ml-1 text-destructive">
                    *
                  </span>
                </span>
              </label>
              {errors.confirmed ? (
                <p
                  id={`${confirmedId}-error`}
                  role="alert"
                  className="mt-1.5 text-xs font-medium text-destructive"
                >
                  {errors.confirmed.message}
                </p>
              ) : null}
            </div>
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
            <Button type="submit" disabled={isSubmitting} className="min-w-44 gap-2">
              {isSubmitting ? (
                <LoaderCircle aria-hidden="true" className="animate-spin" />
              ) : null}
              {isSubmitting ? "Converting…" : "Convert to Operator"}
            </Button>
          </footer>
        </form>
      </dialog>
    </>
  );
}
