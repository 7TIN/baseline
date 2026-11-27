"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import {
  FolderIcon,
  GridIcon,
  SettingsIcon,
  TicketIcon,
  UsersIcon,
} from "@/components/icons";
import { cn } from "@/components/ui";

const NAV_ITEMS = [
  { href: "/", label: "Dashboard", testId: "nav-dashboard", icon: GridIcon },
  { href: "/projects", label: "Projects", testId: "nav-projects", icon: FolderIcon },
  { href: "/clients", label: "Clients", testId: "nav-clients", icon: UsersIcon },
  { href: "/tickets", label: "Tickets", testId: "nav-tickets", icon: TicketIcon },
  { href: "/settings", label: "Settings", testId: "nav-settings", icon: SettingsIcon },
];

export function SidebarNav({ orientation = "vertical" }: { orientation?: "vertical" | "horizontal" }) {
  const pathname = usePathname();

  return (
    <nav
      className={cn(
        orientation === "vertical"
          ? "flex flex-col gap-1"
          : "flex items-center gap-1 overflow-x-auto py-2",
      )}
      aria-label="Main navigation"
    >
      {NAV_ITEMS.map((item) => {
        const active = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
        const Icon = item.icon;
        return (
          <Link
            key={item.href}
            href={item.href}
            data-testid={item.testId}
            className={cn(
              "nav-link whitespace-nowrap",
              active && "nav-link-active",
              orientation === "horizontal" && "px-3 py-1.5",
            )}
          >
            <Icon className="h-4 w-4" />
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}

export function LogoutButton({ compact = false }: { compact?: boolean }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);

  async function logout() {
    setPending(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      router.push("/login");
      router.refresh();
    } finally {
      setPending(false);
    }
  }

  return (
    <button
      type="button"
      onClick={logout}
      disabled={pending}
      data-testid="logout-button"
      className={cn(
        "btn btn-ghost",
        compact ? "px-3 py-1.5 text-xs" : "w-full justify-start px-3 py-2 text-sm",
      )}
    >
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-4 w-4" aria-hidden>
        <path d="M14 5h4a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1h-4M10 8l-4 4 4 4M6 12h10" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      {pending ? "Signing out…" : "Sign out"}
    </button>
  );
}
