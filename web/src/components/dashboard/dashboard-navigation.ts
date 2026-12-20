import {
  ClipboardList,
  ClipboardPlus,
  CreditCard,
  LayoutDashboard,
  MapPinned,
  Recycle,
  Shapes,
  UserRound,
  UsersRound,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";

export type DashboardRole = "customer" | "admin" | "operator";

export interface DashboardNavItem {
  label: string;
  href: string;
  icon: LucideIcon;
  activeMatch: "exact" | "subtree";
}

export const dashboardHomeByRole: Record<DashboardRole, string> = {
  customer: "/dashboard",
  admin: "/admin/dashboard",
  operator: "/operator/dashboard",
};

export const dashboardRoleLabels: Record<DashboardRole, string> = {
  customer: "Customer",
  admin: "Admin",
  operator: "Operator",
};

export const dashboardNavigation: Record<
  DashboardRole,
  readonly DashboardNavItem[]
> = {
  customer: [
    {
      label: "Overview",
      href: "/dashboard",
      icon: LayoutDashboard,
      activeMatch: "exact",
    },
    {
      label: "Request Pickup",
      href: "/dashboard/request-pickup",
      icon: ClipboardPlus,
      activeMatch: "subtree",
    },
    {
      label: "My Requests",
      href: "/dashboard/requests",
      icon: ClipboardList,
      activeMatch: "subtree",
    },
    {
      label: "Payments",
      href: "/dashboard/payments",
      icon: CreditCard,
      activeMatch: "subtree",
    },
    {
      label: "My Profile",
      href: "/dashboard/profile",
      icon: UserRound,
      activeMatch: "subtree",
    },
  ],
  admin: [
    {
      label: "Overview",
      href: "/admin/dashboard",
      icon: LayoutDashboard,
      activeMatch: "exact",
    },
    {
      label: "Categories",
      href: "/admin/categories",
      icon: Shapes,
      activeMatch: "subtree",
    },
    {
      label: "Collection Areas",
      href: "/admin/areas",
      icon: MapPinned,
      activeMatch: "subtree",
    },
    {
      label: "Operators",
      href: "/admin/operators",
      icon: UsersRound,
      activeMatch: "subtree",
    },
    {
      label: "Collection Requests",
      href: "/admin/requests",
      icon: ClipboardList,
      activeMatch: "subtree",
    },
  ],
  operator: [
    {
      label: "Overview",
      href: "/operator/dashboard",
      icon: LayoutDashboard,
      activeMatch: "exact",
    },
    {
      label: "Assigned Requests",
      href: "/operator/requests",
      icon: ClipboardList,
      activeMatch: "subtree",
    },
    {
      label: "Recycling",
      href: "/operator/recycling",
      icon: Recycle,
      activeMatch: "subtree",
    },
  ],
};

export function isDashboardRole(role: unknown): role is DashboardRole {
  return role === "customer" || role === "admin" || role === "operator";
}

export function isDashboardNavItemActive(
  pathname: string,
  item: DashboardNavItem,
): boolean {
  if (pathname === item.href) {
    return true;
  }

  return (
    item.activeMatch === "subtree" && pathname.startsWith(`${item.href}/`)
  );
}

export function getDashboardPageTitle(
  pathname: string,
  role: DashboardRole,
): string {
  const item = [...dashboardNavigation[role]]
    .filter(
      (candidate) =>
        pathname === candidate.href ||
        (candidate.activeMatch === "subtree" &&
          pathname.startsWith(`${candidate.href}/`)),
    )
    .sort((left, right) => right.href.length - left.href.length)[0];

  if (!item) {
    return "Overview";
  }

  const childSegments = pathname
    .slice(item.href.length)
    .split("/")
    .filter(Boolean);

  if (childSegments.length === 0) {
    return item.label;
  }

  if (item.label.toLowerCase().includes("requests")) {
    return "Request Details";
  }

  const lastSegment = childSegments[childSegments.length - 1];
  return lastSegment
    .split("-")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}
