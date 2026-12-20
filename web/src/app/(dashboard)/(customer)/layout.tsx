import type { ReactNode } from "react";
import { requireDashboardRole } from "@/lib/core/dashboard-session";

export default async function CustomerDashboardLayout({
  children,
}: Readonly<{ children: ReactNode }>) {
  await requireDashboardRole("customer");
  return children;
}
