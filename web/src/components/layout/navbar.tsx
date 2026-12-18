"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  ChevronDown,
  LayoutDashboard,
  LogOut,
  Menu,
  UserRound,
  X,
} from "lucide-react";
import { authClient, useSession } from "@/lib/auth-client";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import NavbarSkeleton from "./NavbarSkeleton";
import NavbarDropdown from "./NavbarDropdown";

const navigationLinks = [
  { label: "Home", href: "/" },
  { label: "About Us", href: "/about" },
  { label: "Services", href: "/services" },
  { label: "Categories", href: "/waste-categories" },
] as const;

const accountLinks = [
  { label: "Login", href: "/login" },
  { label: "Register", href: "/register" },
] as const;

export function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const { data, isPending } = useSession();
  const user = data?.user;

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

  // Close mobile menu with Escape key
  useEffect(() => {
    if (!menuOpen) return;

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setMenuOpen(false);
        menuButtonRef.current?.focus();
      }
    }

    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [menuOpen]);

  const isCurrentPage = (href: string) => pathname === href;
  if (isPending) {
    return <NavbarSkeleton />;
  }
  return (
    <header className="sticky top-0 z-50 w-full bg-background shadow-[0_2px_12px_rgba(32,40,36,0.07)]">
      <nav
        aria-label="Main navigation"
        className="mx-auto flex h-19 max-w-360 items-center justify-between px-5 sm:px-8 lg:px-12"
      >
        {/* Logo */}
        <Link
          href="/"
          aria-label="EcoCycle homepage"
          className="relative flex h-50 w-50 shrink-0 items-center"
        >
          <Image
            src="/images/logo-ecocycle.png"
            alt="EcoCycle"
            fill
            priority
            sizes="160px"
            className="object-contain object-left"
          />
        </Link>

        {/* Desktop Navigation */}
        <div className="hidden items-center lg:flex">
          <div className="flex items-center gap-8 xl:gap-10">
            {navigationLinks.map(({ label, href }) => (
              <Link
                key={href}
                href={href}
                aria-current={isCurrentPage(href) ? "page" : undefined}
                className={`relative py-2 text-[15px] font-medium transition-colors duration-200 ${
                  isCurrentPage(href)
                    ? "text-primary after:absolute after:bottom-0 after:left-0 after:h-0.5 after:w-full after:rounded-full after:bg-accent"
                    : "text-foreground hover:text-primary"
                }`}
              >
                {label}
              </Link>
            ))}
          </div>

          {/* Account Actions */}
          {user ? (
            <NavbarDropdown user={user} />
          ) : (
            <div className="ml-10 flex items-center gap-3 xl:ml-14">
              <Link
                href="/login"
                className="inline-flex h-10 items-center justify-center rounded-full border border-primary px-6 text-sm font-semibold text-primary transition-colors duration-200 hover:bg-primary hover:text-primary-foreground"
              >
                Login
              </Link>

              <Link
                href="/register"
                className="inline-flex h-10 items-center justify-center rounded-full bg-primary px-6 text-sm font-semibold text-primary-foreground transition-colors duration-200 hover:bg-secondary"
              >
                Register
              </Link>
            </div>
          )}
        </div>

        {/* Mobile Menu Button */}
        <div className="flex items-center gap-2 lg:hidden ">
          <div>{user ? <NavbarDropdown user={user} /> : ""}</div>
          <button
            ref={menuButtonRef}
            type="button"
            aria-label={menuOpen ? "Close menu" : "Open menu"}
            aria-expanded={menuOpen}
            aria-controls="mobile-navigation"
            onClick={() => setMenuOpen((open) => !open)}
            className="inline-flex size-10 items-center justify-center rounded-lg text-primary transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary lg:hidden"
          >
            {menuOpen ? (
              <X size={24} aria-hidden="true" />
            ) : (
              <Menu size={24} aria-hidden="true" />
            )}
          </button>
        </div>
      </nav>

      {/* Mobile Navigation */}
      {menuOpen && (
        <div
          id="mobile-navigation"
          className="absolute left-0 top-full w-full bg-background px-5 pb-6 pt-3 shadow-[0_8px_20px_rgba(32,40,36,0.08)] lg:hidden sm:px-8"
        >
          <div className="flex flex-col gap-1">
            {navigationLinks.map(({ label, href }) => (
              <Link
                key={href}
                href={href}
                aria-current={isCurrentPage(href) ? "page" : undefined}
                className={`rounded-lg px-3 py-3 text-[15px] font-medium transition-colors ${
                  isCurrentPage(href)
                    ? "bg-primary/5 text-primary"
                    : "text-foreground hover:bg-muted"
                }`}
              >
                {label}
              </Link>
            ))}
          </div>

          {user ? (
            ""
          ) : (
            <div className="mt-4 flex flex-col gap-3 border-t border-border pt-4">
              {accountLinks.map(({ label, href }, index) => (
                <Link
                  key={href}
                  href={href}
                  className={`flex h-11 items-center justify-center rounded-full text-sm font-semibold transition-colors ${
                    index === 0
                      ? "border border-primary text-primary hover:bg-primary hover:text-primary-foreground"
                      : "bg-primary text-primary-foreground hover:bg-secondary"
                  }`}
                >
                  {label}
                </Link>
              ))}
            </div>
          )}
        </div>
      )}
    </header>
  );
}
