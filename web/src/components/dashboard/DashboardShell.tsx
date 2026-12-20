"use client";

import type { ReactNode } from "react";
import { useEffect, useState } from "react";
import type { DashboardUser } from "@/lib/core/dashboard-session";
import type { DashboardRole } from "./dashboard-navigation";
import { DashboardSidebar } from "./DashboardSidebar";
import { DashboardTopbar } from "./DashboardTopbar";

interface DashboardShellProps {
  children: ReactNode;
  role: DashboardRole;
  user: DashboardUser;
}

export function DashboardShell({
  children,
  role,
  user,
}: DashboardShellProps) {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileNavigationOpen, setMobileNavigationOpen] = useState(false);

  useEffect(() => {
    const mediaQuery = window.matchMedia("(min-width: 768px)");
    const closeMobileNavigation = (event: MediaQueryListEvent) => {
      if (event.matches) {
        setMobileNavigationOpen(false);
      }
    };

    mediaQuery.addEventListener("change", closeMobileNavigation);
    return () =>
      mediaQuery.removeEventListener("change", closeMobileNavigation);
  }, []);

  return (
    <div className="min-h-screen overflow-x-clip bg-background">
      <DashboardSidebar
        role={role}
        collapsed={sidebarCollapsed}
        mobileOpen={mobileNavigationOpen}
        onMobileOpenChange={setMobileNavigationOpen}
      />
      <div
        className={`min-h-screen min-w-0 transition-[padding] duration-200 ${
          sidebarCollapsed ? "md:pl-[5.25rem]" : "md:pl-[17rem]"
        }`}
      >
        <DashboardTopbar
          role={role}
          user={user}
          sidebarCollapsed={sidebarCollapsed}
          mobileNavigationOpen={mobileNavigationOpen}
          onToggleSidebar={() =>
            setSidebarCollapsed((currentValue) => !currentValue)
          }
          onOpenMobileNavigation={() =>
            setMobileNavigationOpen((currentValue) => !currentValue)
          }
        />
        <main className="mx-auto min-h-[calc(100vh-76px)] w-full max-w-[1600px] px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
          {children}
        </main>
      </div>
    </div>
  );
}
