import {
  ChevronDown,
  LayoutDashboard,
  LogOut,
  Menu,
  UserRound,
  X,
} from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useRouter } from "next/navigation";
import { authClient } from "@/lib/auth-client";
import {
  dashboardHomeByRole,
  isDashboardRole,
} from "@/components/dashboard/dashboard-navigation";

interface User {
  name?: string | null;
  email: string;
  image?: string | null;
  role?: string | null;
}

interface NavbarDropdownProps {
  user: User;
}

export default function NavbarDropdown({ user }: NavbarDropdownProps) {
  const router = useRouter();
  const dashboardHref = isDashboardRole(user.role)
    ? dashboardHomeByRole[user.role]
    : null;

  const userInitials =
    user?.name
      ?.split(" ")
      .map((namePart) => namePart[0])
      .join("")
      .slice(0, 2)
      .toUpperCase() || "U";

  async function handleSignOut() {
    await authClient.signOut();
    router.replace("/login");
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label="Open account menu"
        className="ml-10 flex h-11 items-center gap-2 rounded-full outline-none focus-visible:ring-3 focus-visible:ring-ring/50 xl:ml-14 cursor-pointer "
      >
        <div className="hover:bg-gray-200 flex items-center gap-1.5 rounded-full p-1.5">
          <Avatar size="sm" className="size-10">
          {user.image ? (
            <AvatarImage src={user?.image} alt={user?.name || "User"} />
          ) : null}
          <AvatarFallback className="bg-[#e5eee9] text-sm font-semibold text-primary">
            {userInitials}
          </AvatarFallback>
        </Avatar>
        <ChevronDown
          size={15}
          strokeWidth={2}
          className="text-foreground"
          aria-hidden="true"
        />
        </div>
      </DropdownMenuTrigger>

      <DropdownMenuContent
        align="end"
        sideOffset={10}
        className="w-62.5 rounded-none border-0 bg-[#fcfcfb] p-0 shadow-[0_8px_24px_rgba(32,40,36,0.16)]"
      >
        <DropdownMenuGroup>
          <DropdownMenuLabel className="flex h-18.5 items-center gap-3 px-4 py-3">
            <Avatar size="lg" className="size-10">
              {user.image ? (
                <AvatarImage src={user?.image} alt={user?.name || "User"} />
              ) : null}
              <AvatarFallback className="bg-[#e5eee9] text-sm font-semibold text-primary">
                {userInitials}
              </AvatarFallback>
            </Avatar>
            <div className="min-w-0">
              <p className="truncate text-[13px] font-semibold leading-5 text-primary">
                {user?.name || "User"}
              </p>
              <p className="truncate text-[10px] leading-4 text-muted-foreground">
                {user?.email}
              </p>
            </div>
            {/* <ChevronDown size={14} className="-ml-1 mt-[-18px] text-foreground" aria-hidden="true" /> */}
          </DropdownMenuLabel>
        </DropdownMenuGroup>

        <div className="border-t border-[#edf0ec] py-2">
          {dashboardHref ? (
            <DropdownMenuItem
              onClick={() => router.push(dashboardHref)}
              className="mx-2 h-10 rounded-md px-3 py-2 text-[13px] font-medium text-foreground focus:bg-muted cursor-pointer"
            >
              <LayoutDashboard size={17} strokeWidth={1.8} aria-hidden="true" />
              <span>Dashboard</span>
            </DropdownMenuItem>
          ) : null}

          <DropdownMenuItem
            onClick={() => router.push("/profile")}
            className="mx-2 h-10 rounded-md px-3 py-2 text-[13px] font-medium text-foreground focus:bg-muted cursor-pointer"
          >
            <UserRound size={17} strokeWidth={1.8} aria-hidden="true" />
            <span>Profile</span>
          </DropdownMenuItem>

          <DropdownMenuItem
            onClick={handleSignOut}
            className="mx-2 h-10 rounded-md px-3 py-2 text-[13px] font-medium text-destructive focus:bg-muted cursor-pointer"
          >
            <LogOut size={17} strokeWidth={1.8} aria-hidden="true" />
            <span>Log out</span>
          </DropdownMenuItem>
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
