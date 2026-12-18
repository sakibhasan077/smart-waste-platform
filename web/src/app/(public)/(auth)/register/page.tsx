import type { Metadata } from "next";

import { RegistrationForm } from "@/components/features/auth/registration/registration-form";

export const metadata: Metadata = {
  title: "Create an Account | EcoCycle",
  description: "Create your EcoCycle Customer account.",
};

export default function RegisterPage() {
  return <RegistrationForm />;
}
