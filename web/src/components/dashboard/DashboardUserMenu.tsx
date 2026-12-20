"use client";

import {
  ChevronDown,
  LayoutDashboard,
  LogOut,
  UserRound,
} from "lucide-react";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { authClient } from "@/lib/auth-client";
import type { DashboardUser } from "@/lib/core/dashboard-session";
import {
  dashboardHomeByRole,
  dashboardRoleLabels,
  type DashboardRole,
} from "./dashboard-navigation";

interface DashboardUserMenuProps {
  user: DashboardUser;
  role: DashboardRole;
}

function getUserInitials(name: string | null, email: string): string {
  const source = name?.trim() || email;
  const initials = source
    .split(/[\s@._-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part.charAt(0))
    .join("")
    .toUpperCase();

  return initials || "?";
}

export function DashboardUserMenu({ user, role }: DashboardUserMenuProps) {
  const router = useRouter();
  const profileHref = role === "customer" ? "/dashboard/profile" : undefined;

  async function handleSignOut() {
    try {
      const { error } = await authClient.signOut();

      if (error) {
        toast.error(error.message || "Unable to log out. Please try again.");
        return;
      }

      router.replace("/login");
      router.refresh();
    } catch (error) {
      console.error("Sign out failed", error);
      toast.error("Unable to log out. Please try again.");
    }
  }

  const initials = getUserInitials(user.name, user.email);

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label="Open account menu"
        className="inline-flex min-h-11 items-center gap-2 rounded-xl px-1.5 text-left outline-none transition-colors hover:bg-muted/80 focus-visible:ring-2 focus-visible:ring-ring"
      >
        <Avatar className="size-9 ring-1 ring-border" size="default">
          {user.image ? (
            <AvatarImage
              src={user.image}
              alt={`${user.name || user.email} profile`}
            />
          ) : null}
          <AvatarFallback className="bg-[#e6eee8] text-xs font-semibold text-primary">
            {initials}
          </AvatarFallback>
        </Avatar>
        <span className="hidden min-w-0 flex-col sm:flex">
          <span className="max-w-36 truncate text-[12px] font-semibold leading-4 text-foreground">
            {user.name?.trim() || user.email}
          </span>
          <span className="text-[10px] leading-4 text-muted-foreground">
            {dashboardRoleLabels[role]}
          </span>
        </span>
        <ChevronDown
          aria-hidden="true"
          className="hidden size-4 text-muted-foreground sm:block"
        />
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        sideOffset={8}
        className="w-64 rounded-xl border border-border bg-popover p-1.5 shadow-[0_12px_36px_rgba(20,46,34,0.14)]"
      >
        <DropdownMenuGroup>
          <DropdownMenuLabel className="flex items-center gap-3 px-2.5 py-3">
            <Avatar className="size-10 ring-1 ring-border">
              {user.image ? (
                <AvatarImage
                  src={user.image}
                  alt={`${user.name || user.email} profile`}
                />
              ) : null}
              <AvatarFallback className="bg-[#e6eee8] text-xs font-semibold text-primary">
                {initials}
              </AvatarFallback>
            </Avatar>
            <span className="min-w-0">
              <span className="block truncate text-[13px] font-semibold text-foreground">
                {user.name?.trim() || user.email}
              </span>
              <span className="mt-0.5 block truncate text-[11px] font-normal text-muted-foreground">
                {user.email}
              </span>
              <span className="mt-1 inline-flex rounded-full bg-primary/8 px-2 py-0.5 text-[10px] font-semibold text-primary">
                {dashboardRoleLabels[role]}
              </span>
            </span>
          </DropdownMenuLabel>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          onClick={() => router.push(dashboardHomeByRole[role])}
          className="h-10 cursor-pointer rounded-lg px-2.5 text-[13px]"
        >
          <LayoutDashboard aria-hidden="true" className="size-4" />
          <span>Dashboard</span>
        </DropdownMenuItem>
        {profileHref ? (
          <DropdownMenuItem
            onClick={() => router.push(profileHref)}
            className="h-10 cursor-pointer rounded-lg px-2.5 text-[13px]"
          >
            <UserRound aria-hidden="true" className="size-4" />
            <span>Profile</span>
          </DropdownMenuItem>
        ) : null}
        <DropdownMenuSeparator />
        <DropdownMenuItem
          onClick={handleSignOut}
          className="h-10 cursor-pointer rounded-lg px-2.5 text-[13px] text-destructive focus:text-destructive"
        >
          <LogOut aria-hidden="true" className="size-4" />
          <span>Log out</span>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
