import type { ReactNode } from "react";
import { requireDashboardRole } from "@/lib/core/dashboard-session";

export default async function AdminDashboardLayout({
  children,
}: Readonly<{ children: ReactNode }>) {
  await requireDashboardRole("admin");
  return children;
}
