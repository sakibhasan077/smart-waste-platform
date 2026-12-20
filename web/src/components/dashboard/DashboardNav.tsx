"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  dashboardNavigation,
  isDashboardNavItemActive,
  type DashboardRole,
} from "./dashboard-navigation";

interface DashboardNavProps {
  role: DashboardRole;
  collapsed?: boolean;
  onNavigate?: () => void;
}

export function DashboardNav({
  role,
  collapsed = false,
  onNavigate,
}: DashboardNavProps) {
  const pathname = usePathname();

  return (
    <nav aria-label="Dashboard navigation" className="flex-1 px-3 py-5">
      <p
        className={`mb-3 px-3 text-[10px] font-semibold uppercase tracking-[0.18em] text-white/55 ${
          collapsed ? "sr-only" : ""
        }`}
      >
        Workspace
      </p>
      <ul className="space-y-1.5">
        {dashboardNavigation[role].map((item) => {
          const Icon = item.icon;
          const isActive = isDashboardNavItemActive(pathname, item);

          return (
            <li key={item.href}>
              <Link
                href={item.href}
                prefetch={false}
                aria-current={isActive ? "page" : undefined}
                aria-label={collapsed ? item.label : undefined}
                title={collapsed ? item.label : undefined}
                onClick={onNavigate}
                className={`group relative flex min-h-11 items-center gap-3 rounded-xl px-3 text-[13px] font-medium transition-colors ${
                  collapsed ? "justify-center px-0" : ""
                } ${
                  isActive
                    ? "bg-white/12 text-white shadow-[inset_0_0_0_1px_rgba(255,255,255,0.07)]"
                    : "text-white/75 hover:bg-white/8 hover:text-white"
                }`}
              >
                {isActive ? (
                  <span
                    aria-hidden="true"
                    className="absolute inset-y-2 left-0 w-[3px] rounded-full bg-accent"
                  />
                ) : null}
                <Icon
                  aria-hidden="true"
                  className={`size-[18px] shrink-0 ${
                    isActive ? "text-accent" : "text-white/70"
                  }`}
                  strokeWidth={1.8}
                />
                <span className={collapsed ? "sr-only" : "truncate"}>
                  {item.label}
                </span>
                {isActive && !collapsed ? (
                  <span
                    aria-hidden="true"
                    className="ml-auto size-1.5 rounded-full bg-accent"
                  />
                ) : null}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
