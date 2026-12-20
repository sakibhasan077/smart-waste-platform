import { Suspense, type ReactNode } from "react";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { getDashboardSession } from "@/lib/core/dashboard-session";

function DashboardLoadingShell() {
  return (
    <main
      aria-label="Loading dashboard"
      className="flex min-h-screen items-center justify-center bg-background px-6"
    >
      <div role="status" className="flex items-center gap-3 text-sm text-muted-foreground">
        <span
          aria-hidden="true"
          className="size-5 animate-spin rounded-full border-2 border-primary/20 border-t-primary"
        />
        <span>Loading your workspace…</span>
      </div>
    </main>
  );
}

async function AuthenticatedDashboard({
  children,
}: {
  children: ReactNode;
}) {
  const { role, user } = await getDashboardSession();

  return (
    <DashboardShell role={role} user={user}>
      {children}
    </DashboardShell>
  );
}

export default function DashboardLayout({
  children,
}: Readonly<{ children: ReactNode }>) {
  return (
    <Suspense fallback={<DashboardLoadingShell />}>
      <AuthenticatedDashboard>{children}</AuthenticatedDashboard>
    </Suspense>
  );
}
