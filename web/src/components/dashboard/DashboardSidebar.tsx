"use client";

import { Dialog } from "@base-ui/react/dialog";
import Image from "next/image";
import { Recycle, X } from "lucide-react";
import Link from "next/link";
import {
  dashboardRoleLabels,
  type DashboardRole,
} from "./dashboard-navigation";
import { DashboardNav } from "./DashboardNav";

interface DashboardSidebarProps {
  role: DashboardRole;
  collapsed: boolean;
  mobileOpen: boolean;
  onMobileOpenChange: (open: boolean) => void;
}

function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <div
      className={`flex h-19 items-center justify-center border-b border-white/10 ${
        compact ? "" : "px-4"
      }`}
    >
      <Link
        href="/"
        aria-label="EcoCycle home"
        className={`relative flex items-center justify-center outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-primary ${
          compact ? "h-full w-full" : "h-[68px] w-full max-w-[240px]"
        }`}
      >
        {compact ? (
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-accent text-primary">
            <Recycle aria-hidden="true" className="size-5.25" strokeWidth={2} />
          </span>
        ) : (
          <Image
            src="/images/dashboard-logo.png"
            alt="EcoCycle Waste Management"
            fill
            sizes="200px"
            className="object-cover object-center"
          />
        )}
      </Link>
    </div>
  );
}

function SidebarContent({
  role,
  collapsed,
  onNavigate,
}: {
  role: DashboardRole;
  collapsed: boolean;
  onNavigate?: () => void;
}) {
  return (
    <>
      <Brand compact={collapsed} />
      <div className="flex min-h-0 flex-1 flex-col">
        <DashboardNav
          role={role}
          collapsed={collapsed}
          onNavigate={onNavigate}
        />
        {!collapsed ? (
          <div className="mx-4 mb-4 rounded-xl border border-white/10 bg-white/5 px-3.5 py-3">
            <p className="text-[11px] font-semibold text-white/90">
              {dashboardRoleLabels[role]} workspace
            </p>
            <p className="mt-1 text-[10px] leading-4 text-white/55">
              A cleaner community starts with every collection.
            </p>
          </div>
        ) : null}
      </div>
    </>
  );
}

export function DashboardSidebar({
  role,
  collapsed,
  mobileOpen,
  onMobileOpenChange,
}: DashboardSidebarProps) {
  return (
    <>
      <aside
        aria-label="Dashboard sidebar"
        className={`fixed inset-y-0 left-0 z-30 hidden flex-col bg-primary text-white transition-[width] duration-200 md:flex ${
          collapsed ? "w-21" : "w-68"
        }`}
      >
        <SidebarContent role={role} collapsed={collapsed} />
      </aside>

      <Dialog.Root open={mobileOpen} onOpenChange={onMobileOpenChange}>
        <Dialog.Portal>
          <Dialog.Backdrop className="fixed inset-0 z-40 bg-[#10231b]/55 backdrop-blur-[2px] transition-opacity data-[ending-style]:opacity-0 data-[starting-style]:opacity-0 md:hidden" />
          <Dialog.Viewport className="fixed inset-0 z-50 flex md:hidden">
            <Dialog.Popup className="flex h-full w-[min(88vw,18rem)] max-w-full flex-col bg-primary text-white shadow-[16px_0_48px_rgba(10,30,22,0.25)] outline-none transition-transform duration-200 data-[ending-style]:-translate-x-full data-[starting-style]:-translate-x-full">
              <Dialog.Title className="sr-only">
                Dashboard navigation
              </Dialog.Title>
              <Dialog.Description className="sr-only">
                {dashboardRoleLabels[role]} navigation menu
              </Dialog.Description>
              <div className="flex items-center border-b border-white/10 pr-3">
                <div className="min-w-0 flex-1">
                  <Brand />
                </div>
                <Dialog.Close
                  aria-label="Close navigation menu"
                  className="inline-flex size-10 shrink-0 items-center justify-center rounded-lg text-white/75 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                >
                  <X aria-hidden="true" className="size-5" />
                </Dialog.Close>
              </div>
              <div className="flex min-h-0 flex-1 flex-col">
                <DashboardNav
                  role={role}
                  onNavigate={() => onMobileOpenChange(false)}
                />
                <div className="mx-4 mb-4 rounded-xl border border-white/10 bg-white/5 px-3.5 py-3">
                  <p className="text-[11px] font-semibold text-white/90">
                    {dashboardRoleLabels[role]} workspace
                  </p>
                  <p className="mt-1 text-[10px] leading-4 text-white/55">
                    A cleaner community starts with every collection.
                  </p>
                </div>
              </div>
            </Dialog.Popup>
          </Dialog.Viewport>
        </Dialog.Portal>
      </Dialog.Root>
    </>
  );
}
