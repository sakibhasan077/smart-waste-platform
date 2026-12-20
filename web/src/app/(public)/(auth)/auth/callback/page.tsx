import { redirect } from "next/navigation";
import { dashboardHomeByRole } from "@/components/dashboard/dashboard-navigation";
import { getDashboardSession } from "@/lib/core/dashboard-session";

export default async function AuthCallbackPage() {
  const { role } = await getDashboardSession();
  redirect(dashboardHomeByRole[role]);
}
