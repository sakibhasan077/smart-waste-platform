import { cache } from "react";
import { redirect } from "next/navigation";
import { getServerSession } from "./server-session";
import {
  isDashboardRole,
  type DashboardRole,
} from "@/components/dashboard/dashboard-navigation";

export interface DashboardUser {
  id: string;
  name: string | null;
  email: string;
  image: string | null;
}

export const getDashboardSession = cache(async () => {
  const session = await getServerSession();

  if (!session) {
    redirect("/login");
  }

  if (!isDashboardRole(session.user.role)) {
    redirect("/forbidden");
  }

  return {
    role: session.user.role,
    user: {
      id: session.user.id,
      name: session.user.name || null,
      email: session.user.email,
      image: session.user.image || null,
    } satisfies DashboardUser,
  };
});

export const requireDashboardRole = cache(
  async (requiredRole: DashboardRole) => {
    const dashboardSession = await getDashboardSession();

    if (dashboardSession.role !== requiredRole) {
      redirect("/forbidden");
    }

    return dashboardSession;
  },
);
