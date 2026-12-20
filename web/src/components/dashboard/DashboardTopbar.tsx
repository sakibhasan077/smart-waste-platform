"use client";

import {
  Bell,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  X,
} from "lucide-react";
import { usePathname } from "next/navigation";
import { Button } from "@/components/ui/button";
import type { DashboardUser } from "@/lib/core/dashboard-session";
import {
  dashboardRoleLabels,
  getDashboardPageTitle,
  type DashboardRole,
} from "./dashboard-navigation";
import { DashboardUserMenu } from "./DashboardUserMenu";

interface DashboardTopbarProps {
  role: DashboardRole;
  user: DashboardUser;
  sidebarCollapsed: boolean;
  mobileNavigationOpen: boolean;
  onToggleSidebar: () => void;
  onOpenMobileNavigation: () => void;
}

export function DashboardTopbar({
  role,
  user,
  sidebarCollapsed,
  mobileNavigationOpen,
  onToggleSidebar,
  onOpenMobileNavigation,
}: DashboardTopbarProps) {
  const pathname = usePathname();
  const pageTitle = getDashboardPageTitle(pathname, role);

  return (
    <header className="sticky top-0 z-20 flex min-h-[76px] items-center justify-between gap-3 border-b border-border/80 bg-background/95 px-4 backdrop-blur-sm sm:px-6 lg:px-8">
      <div className="flex min-w-0 items-center gap-3">
        <Button
          type="button"
          variant="ghost"
          size="icon-lg"
          aria-label={
            mobileNavigationOpen ? "Close navigation menu" : "Open navigation menu"
          }
          aria-haspopup="dialog"
          aria-expanded={mobileNavigationOpen}
          onClick={onOpenMobileNavigation}
          className="md:hidden"
        >
          {mobileNavigationOpen ? (
            <X aria-hidden="true" className="size-5" />
          ) : (
            <Menu aria-hidden="true" className="size-5" />
          )}
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="icon-lg"
          aria-label={
            sidebarCollapsed ? "Expand dashboard sidebar" : "Collapse dashboard sidebar"
          }
          onClick={onToggleSidebar}
          className="hidden md:inline-flex"
        >
          {sidebarCollapsed ? (
            <PanelLeftOpen aria-hidden="true" className="size-5" />
          ) : (
            <PanelLeftClose aria-hidden="true" className="size-5" />
          )}
        </Button>
        <div className="min-w-0">
          <p className="mb-0.5 truncate text-[10px] font-semibold uppercase tracking-[0.17em] text-secondary">
            {dashboardRoleLabels[role]} workspace
          </p>
          <h1 className="truncate font-heading text-base font-bold leading-6 text-foreground sm:text-lg">
            {pageTitle}
          </h1>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-2 sm:gap-3">
        <Button
          type="button"
          variant="ghost"
          size="icon-lg"
          disabled
          aria-label="Notifications are not available yet"
          title="Notifications are not available yet"
          className="relative text-muted-foreground"
        >
          <Bell aria-hidden="true" className="size-[18px]" />
        </Button>
        <span aria-hidden="true" className="hidden h-8 w-px bg-border sm:block" />
        <DashboardUserMenu user={user} role={role} />
      </div>
    </header>
  );
}
