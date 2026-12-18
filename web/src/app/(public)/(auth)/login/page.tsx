import type { Metadata } from "next";

import { LoginForm } from "@/components/features/auth/login/login-form";

export const metadata: Metadata = {
  title: "Sign In | EcoCycle",
  description: "Sign in to your EcoCycle account.",
};

export default function LoginPage() {
  return <LoginForm />;
}
