import type { ReactNode } from "react";
import { requireDashboardRole } from "@/lib/core/dashboard-session";

export default async function OperatorDashboardLayout({
  children,
}: Readonly<{ children: ReactNode }>) {
  await requireDashboardRole("operator");
  return children;
}
