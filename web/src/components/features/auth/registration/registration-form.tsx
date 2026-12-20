"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import {
  Eye,
  EyeOff,
  LoaderCircle,
  LockKeyhole,
  Mail,
  Phone,
  UserRound,
} from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { useForm } from "react-hook-form";
import toast from "react-hot-toast";

import {
  registrationSchema,
  type RegistrationFormValues,
} from "@/components/features/auth/registration/registration-schema";
import { Button } from "@/components/ui/button";
import { authClient } from "@/lib/auth-client";
import { useRouter } from "next/navigation";

type TextFieldName =
  | "fullName"
  | "email"
  | "phoneNumber"
  | "password"
  | "confirmPassword";

const inputFields: {
  name: TextFieldName;
  label: string;
  placeholder: string;
  type?: "text" | "email" | "tel";
  autoComplete: string;
  icon: typeof UserRound;
}[] = [
  {
    name: "fullName",
    label: "Full Name",
    placeholder: "Enter your full name",
    autoComplete: "name",
    icon: UserRound,
  },
  {
    name: "email",
    label: "Email Address",
    placeholder: "you@example.com",
    type: "email",
    autoComplete: "email",
    icon: Mail,
  },
  {
    name: "phoneNumber",
    label: "Phone Number",
    placeholder: "01XXXXXXXXX",
    type: "tel",
    autoComplete: "tel",
    icon: Phone,
  },
];

export function RegistrationForm() {
  const router = useRouter();
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [confirmPasswordVisible, setConfirmPasswordVisible] = useState(false);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegistrationFormValues>({
    resolver: zodResolver(registrationSchema),
    mode: "onSubmit",
    reValidateMode: "onChange",
    defaultValues: {
      fullName: "",
      email: "",
      phoneNumber: "",
      password: "",
      confirmPassword: "",
      acceptedTerms: false,
    },
  });

  async function onValidSubmit(data: RegistrationFormValues) {
    try {
      const { error } = await authClient.signUp.email({
        name: data.fullName,
        email: data.email,
        password: data.password,
        phoneNumber: data.phoneNumber,
        acceptedTerms: data.acceptedTerms,
      });

      if (error) {
        const duplicateEmail =
          error.code === "USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL" ||
          (error.message ?? "").toLowerCase().includes("already exists");

        toast.error(
          duplicateEmail
            ? "An account with this email already exists."
            : error.message ||
                "We couldn't create your account. Please try again.",
        );
        return;
      }

      // The requirements specify a success result but no post-registration route.
      toast.success("Your Customer account has been created.");
      router.push("/login");
    } catch {
      toast.error(
        "Unable to reach the registration service. Please try again.",
      );
    }
  }

  async function handleGoogleClick() {
    if (isGoogleLoading) return;

    setIsGoogleLoading(true);

    try {
      toast.loading("Connecting to Google...", {
        id: "google-signup",
      });

      const { data, error } = await authClient.signIn.social({
        provider: "google",
        callbackURL: "/auth/callback",
        errorCallbackURL: "/register",
      });

      if (error) {
        toast.error(
          error.message || "Unable to connect with Google. Please try again.",
          { id: "google-signup" },
        );
        setIsGoogleLoading(false);
        return;
      }

      if (data?.url) {
        window.location.assign(data.url);
        return;
      }

      toast.error("Unable to connect with Google. Please try again.", {
        id: "google-signup",
      });
      setIsGoogleLoading(false);
    } catch {
      toast.error("Unable to connect with Google. Please try again.", {
        id: "google-signup",
      });
      setIsGoogleLoading(false);
    }
  }

  return (
    <>
      <section className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6 sm:py-14 lg:px-8 lg:py-16">
        <div className="mx-auto max-w-130 rounded-2xl border border-border bg-card p-5 shadow-[0_16px_48px_rgba(23,76,60,0.08)] sm:p-8 md:p-10">
          <header className="mb-7 text-center sm:mb-8">
            <p className="mb-2 text-sm font-semibold tracking-[0.14em] text-secondary uppercase">
              Join the movement
            </p>
            <h1 className="font-heading text-3xl leading-tight font-bold tracking-tight text-foreground sm:text-4xl">
              Create your account
            </h1>
            <p className="mt-3 text-sm leading-6 text-muted-foreground sm:text-base">
              Start making a difference with smarter waste collection.
            </p>
          </header>

          <div className="mb-6 flex items-start gap-3 rounded-xl border border-primary/15 bg-primary/4.5 px-4 py-3.5">
            <span
              aria-hidden="true"
              className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-accent text-xs font-bold text-primary"
            >
              ✓
            </span>
            <p className="text-sm leading-5 text-foreground">
              <span className="font-semibold">Customer account</span>
              <span className="text-muted-foreground">
                {" "}
                — public registration is for Customers only.
              </span>
            </p>
          </div>

          <form
            noValidate
            onSubmit={handleSubmit(onValidSubmit)}
            className="space-y-4"
          >
            {inputFields.map(
              ({
                name,
                label,
                placeholder,
                type = "text",
                autoComplete,
                icon: Icon,
              }) => {
                const error = errors[name];
                return (
                  <div key={name}>
                    <label
                      htmlFor={name}
                      className="mb-1.5 block text-sm font-semibold text-foreground"
                    >
                      {label}
                      <span
                        aria-hidden="true"
                        className="ml-1 text-destructive"
                      >
                        *
                      </span>
                    </label>
                    <div className="relative">
                      <Icon
                        aria-hidden="true"
                        className="pointer-events-none absolute top-1/2 left-3.5 size-4.5 -translate-y-1/2 text-muted-foreground"
                      />
                      <input
                        id={name}
                        type={type}
                        autoComplete={autoComplete}
                        placeholder={placeholder}
                        aria-invalid={Boolean(error)}
                        aria-describedby={
                          error
                            ? `${name}-error`
                            : name === "phoneNumber"
                              ? "phone-hint"
                              : undefined
                        }
                        className={`h-12 w-full rounded-xl border bg-background pr-4 pl-11 text-sm text-foreground outline-none transition-[border-color,box-shadow] placeholder:text-muted-foreground/80 focus-visible:border-primary focus-visible:ring-3 focus-visible:ring-primary/15 ${error ? "border-destructive focus-visible:border-destructive focus-visible:ring-destructive/15" : "border-border"}`}
                        {...register(name)}
                      />
                    </div>
                    {name === "phoneNumber" && !error && (
                      <p
                        id="phone-hint"
                        className="mt-1.5 text-xs text-muted-foreground"
                      >
                        Use a Bangladesh number, for example 01XXXXXXXXX.
                      </p>
                    )}
                    {error?.message && (
                      <p
                        id={`${name}-error`}
                        role="alert"
                        className="mt-1.5 text-xs font-medium text-destructive"
                      >
                        {error.message}
                      </p>
                    )}
                  </div>
                );
              },
            )}

            <PasswordField
              id="password"
              label="Password"
              placeholder="Create a strong password"
              visible={passwordVisible}
              onToggle={() => setPasswordVisible((visible) => !visible)}
              error={errors.password?.message}
              autoComplete="new-password"
              registration={register("password")}
            />
            <PasswordField
              id="confirmPassword"
              label="Confirm Password"
              placeholder="Enter your password again"
              visible={confirmPasswordVisible}
              onToggle={() => setConfirmPasswordVisible((visible) => !visible)}
              error={errors.confirmPassword?.message}
              autoComplete="new-password"
              registration={register("confirmPassword")}
            />

            <div className="pt-1">
              <label className="flex cursor-pointer items-start gap-2.5 text-sm leading-5 text-muted-foreground">
                <input
                  type="checkbox"
                  className="mt-0.5 size-4 shrink-0 cursor-pointer rounded border-border accent-primary focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
                  aria-invalid={Boolean(errors.acceptedTerms)}
                  aria-describedby={
                    errors.acceptedTerms ? "terms-error" : undefined
                  }
                  {...register("acceptedTerms")}
                />
                <span>
                  I agree to the{" "}
                  <span className="font-semibold text-primary">
                    Terms &amp; Conditions
                  </span>{" "}
                  and acknowledge the Privacy Policy.
                  <span aria-hidden="true" className="ml-1 text-destructive">
                    *
                  </span>
                </span>
              </label>
              {errors.acceptedTerms?.message && (
                <p
                  id="terms-error"
                  role="alert"
                  className="mt-1.5 text-xs font-medium text-destructive"
                >
                  {errors.acceptedTerms.message}
                </p>
              )}
            </div>

            <Button
              type="submit"
              disabled={isSubmitting}
              className="h-12 w-full rounded-xl text-base font-semibold shadow-sm"
            >
              {isSubmitting ? "Please wait…" : "Create Account"}
            </Button>
          </form>

          <div className="my-6 flex items-center gap-3" aria-hidden="true">
            <span className="h-px flex-1 bg-border" />
            <span className="text-xs font-medium text-muted-foreground">
              OR CONTINUE WITH
            </span>
            <span className="h-px flex-1 bg-border" />
          </div>

          <Button
            type="button"
            variant="outline"
            onClick={handleGoogleClick}
            disabled={isGoogleLoading}
            aria-busy={isGoogleLoading}
            className="h-12 w-full rounded-xl border-border bg-card text-sm font-semibold text-foreground hover:bg-background"
          >
            {isGoogleLoading ? (
              <>
                <LoaderCircle
                  aria-hidden="true"
                  className="mr-2 size-4 animate-spin"
                />
                Connecting...
              </>
            ) : (
              <>
                <span
                  aria-hidden="true"
                  className="mr-2 font-bold text-base text-[#4285F4]"
                >
                  G
                </span>
                Continue with Google
              </>
            )}
          </Button>

          <p className="mt-6 text-center text-sm text-muted-foreground">
            Already have an account?{" "}
            <Link
              href="/login"
              className="font-semibold text-primary underline-offset-4 hover:underline focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              Log in
            </Link>
          </p>
        </div>
      </section>
    </>
  );
}

type PasswordFieldProps = {
  id: "password" | "confirmPassword";
  label: string;
  placeholder: string;
  visible: boolean;
  onToggle: () => void;
  error?: string;
  autoComplete: string;
  registration: ReturnType<
    ReturnType<typeof useForm<RegistrationFormValues>>["register"]
  >;
};

function PasswordField({
  id,
  label,
  placeholder,
  visible,
  onToggle,
  error,
  autoComplete,
  registration,
}: PasswordFieldProps) {
  const VisibilityIcon = visible ? EyeOff : Eye;

  return (
    <div>
      <label
        htmlFor={id}
        className="mb-1.5 block text-sm font-semibold text-foreground"
      >
        {label}
        <span aria-hidden="true" className="ml-1 text-destructive">
          *
        </span>
      </label>
      <div className="relative">
        <LockKeyhole
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 left-3.5 size-4.5 -translate-y-1/2 text-muted-foreground"
        />
        <input
          id={id}
          type={visible ? "text" : "password"}
          autoComplete={autoComplete}
          placeholder={placeholder}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${id}-error` : undefined}
          className={`h-12 w-full rounded-xl border bg-background pr-12 pl-11 text-sm text-foreground outline-none transition-[border-color,box-shadow] placeholder:text-muted-foreground/80 focus-visible:border-primary focus-visible:ring-3 focus-visible:ring-primary/15 ${error ? "border-destructive focus-visible:border-destructive focus-visible:ring-destructive/15" : "border-border"}`}
          {...registration}
        />
        <button
          type="button"
          aria-label={`${visible ? "Hide" : "Show"} ${label.toLowerCase()}`}
          aria-pressed={visible}
          onClick={onToggle}
          className="absolute top-1/2 right-2 flex size-9 -translate-y-1/2 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-primary"
        >
          <VisibilityIcon aria-hidden="true" className="size-4.5" />
        </button>
      </div>
      {error && (
        <p
          id={`${id}-error`}
          role="alert"
          className="mt-1.5 text-xs font-medium text-destructive"
        >
          {error}
        </p>
      )}
    </div>
  );
}
