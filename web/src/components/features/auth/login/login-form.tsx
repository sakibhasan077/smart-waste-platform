"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Eye, EyeOff, LoaderCircle, LockKeyhole, Mail } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import toast from "react-hot-toast";

import { Button } from "@/components/ui/button";
import { authClient } from "@/lib/auth-client";
import { loginSchema, type LoginFormValues } from "./login-schema";

const roleDestinations: Record<string, string> = {
  admin: "/admin/dashboard",
  operator: "/operator/dashboard",
  customer: "/dashboard",
};

function getLoginErrorMessage(code?: string) {
  if (code === "EMAIL_NOT_VERIFIED") {
    return "Please verify your email address before signing in.";
  }

  if (code === "INVALID_EMAIL_OR_PASSWORD") {
    return "The email address or password is incorrect.";
  }

  return "We couldn't sign you in. Check your details and try again.";
}

export function LoginForm() {
  const router = useRouter();
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const [isLoginLoading, setIsLoginLoading] = useState(false);
  const [passwordVisible, setPasswordVisible] = useState(false);
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    mode: "onSubmit",
    reValidateMode: "onChange",
    defaultValues: { email: "", password: "" },
  });

  async function onValidSubmit(values: LoginFormValues) {
    if (isLoginLoading) return;

    setIsLoginLoading(true);
    try {
      const { data, error } = await authClient.signIn.email({
        email: values.email,
        password: values.password,
      });

      if (error || !data) {
        toast.error(getLoginErrorMessage(error?.code));
        return;
      }

      // The role comes from Better Auth's server response, never from form input.
      const role = data.user.role;
      const destination =
        typeof role === "string" ? roleDestinations[role] : undefined;
      if (!destination) {
        toast.error(
          "We couldn't verify your account access. Please contact support.",
        );
        return;
      }

      toast.success("Signed in successfully.");
      router.replace(destination);
    } catch {
      toast.error("Unable to reach the sign-in service. Please try again.");
    } finally {
      setIsLoginLoading(false);
    }
  }
  // -------------------------------
  async function handleGoogleClick() {
    if (isGoogleLoading) return;

    setIsGoogleLoading(true);

    try {
      toast.loading("Connecting to Google...", {
        id: "google-signin",
      });

      const { data, error } = await authClient.signIn.social({
        provider: "google",
        callbackURL: "/auth/callback",
        errorCallbackURL: "/login",
      });

      if (error) {
        toast.error(
          error.message || "Unable to connect with Google. Please try again.",
          { id: "google-signin" },
        );
        setIsGoogleLoading(false);
        return;
      }
      if (!data) {
        toast.error("Unable to connect with Google. Please try again.", {
          id: "google-signin",
        });
        setIsGoogleLoading(false);
        return;
      }

      if (!("user" in data)) {
        if (data.url) {
          window.location.assign(data.url);
        } else {
          toast.error("Unable to connect with Google. Please try again.", {
            id: "google-signin",
          });
          setIsGoogleLoading(false);
        }
        return;
      }

      const role = data.user.role;
      const destination =
        typeof role === "string" ? roleDestinations[role] : undefined;
      if (!destination) {
        toast.error(
          "We couldn't verify your account access. Please contact support.",
        );
        return;
      }

      router.replace(destination);
    } catch {
      toast.error("Unable to connect with Google. Please try again.", {
        id: "google-signin",
      });
      setIsGoogleLoading(false);
    }
  }

  return (
    <section className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6 sm:py-14 lg:px-8 lg:py-16">
      <div className="mx-auto max-w-130 rounded-2xl border border-border bg-card p-5 shadow-[0_16px_48px_rgba(23,76,60,0.08)] sm:p-8 md:p-10">
        <header className="mb-7 text-center sm:mb-8">
          <p className="mb-2 text-sm font-semibold tracking-[0.14em] text-secondary uppercase">
            Welcome back
          </p>
          <h1 className="font-heading text-3xl leading-tight font-bold tracking-tight text-foreground sm:text-4xl">
            Sign in to EcoCycle
          </h1>
          <p className="mt-3 text-sm leading-6 text-muted-foreground sm:text-base">
            Continue managing your waste collection in one place.
          </p>
        </header>

        <form
          noValidate
          onSubmit={handleSubmit(onValidSubmit)}
          className="space-y-4"
        >
          <div>
            <label
              htmlFor="email"
              className="mb-1.5 block text-sm font-semibold text-foreground"
            >
              Email Address
              <span aria-hidden="true" className="ml-1 text-destructive">
                *
              </span>
            </label>
            <div className="relative">
              <Mail
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 left-3.5 size-4.5 -translate-y-1/2 text-muted-foreground"
              />
              <input
                id="email"
                type="email"
                autoComplete="email"
                placeholder="you@example.com"
                aria-invalid={Boolean(errors.email)}
                aria-describedby={errors.email ? "email-error" : undefined}
                className={`h-12 w-full rounded-xl border bg-background pr-4 pl-11 text-sm text-foreground outline-none transition-[border-color,box-shadow] placeholder:text-muted-foreground/80 focus-visible:border-primary focus-visible:ring-3 focus-visible:ring-primary/15 ${errors.email ? "border-destructive focus-visible:border-destructive focus-visible:ring-destructive/15" : "border-border"}`}
                {...register("email")}
              />
            </div>
            {errors.email?.message && (
              <p
                id="email-error"
                role="alert"
                className="mt-1.5 text-xs font-medium text-destructive"
              >
                {errors.email.message}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="password"
              className="mb-1.5 block text-sm font-semibold text-foreground"
            >
              Password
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
                id="password"
                type={passwordVisible ? "text" : "password"}
                autoComplete="current-password"
                placeholder="Enter your password"
                aria-invalid={Boolean(errors.password)}
                aria-describedby={
                  errors.password ? "password-error" : undefined
                }
                className={`h-12 w-full rounded-xl border bg-background pr-12 pl-11 text-sm text-foreground outline-none transition-[border-color,box-shadow] placeholder:text-muted-foreground/80 focus-visible:border-primary focus-visible:ring-3 focus-visible:ring-primary/15 ${errors.password ? "border-destructive focus-visible:border-destructive focus-visible:ring-destructive/15" : "border-border"}`}
                {...register("password")}
              />
              <button
                type="button"
                aria-label={`${passwordVisible ? "Hide" : "Show"} password`}
                aria-pressed={passwordVisible}
                onClick={() => setPasswordVisible((visible) => !visible)}
                className="absolute top-1/2 right-2 flex size-9 -translate-y-1/2 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-primary"
              >
                {passwordVisible ? (
                  <EyeOff aria-hidden="true" className="size-4.5" />
                ) : (
                  <Eye aria-hidden="true" className="size-4.5" />
                )}
              </button>
            </div>
            {errors.password?.message && (
              <p
                id="password-error"
                role="alert"
                className="mt-1.5 text-xs font-medium text-destructive"
              >
                {errors.password.message}
              </p>
            )}
          </div>

          <Button
            type="submit"
            disabled={isLoginLoading}
            aria-busy={isLoginLoading}
            className="h-12 w-full rounded-xl text-base font-semibold shadow-sm"
          >
            {isLoginLoading ? (
              <>
                <LoaderCircle
                  aria-hidden="true"
                  className="mr-2 size-4 animate-spin"
                />
                Signing in...
              </>
            ) : (
              "Sign In"
            )}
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
          Don&apos;t have an account?{" "}
          <Link
            href="/register"
            className="font-semibold text-primary underline-offset-4 hover:underline focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            Create an account
          </Link>
        </p>
      </div>
    </section>
  );
}
