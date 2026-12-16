"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Users,
  House,
  Sparkles,
  CalendarDays,
  Bell,
  BellRing,
  CircleUserRound,
  Search,
  UserCircle,
} from "lucide-react";

import type { ReactNode } from "react";

import LogoutButton from "@/components/auth/LogoutButton";
import { ROLE_LABEL } from "@/lib/auth/roles";
import type { SessionUser } from "@/lib/auth/session";

const navigation = [
  {
    label: "Dashboard",
    href: "/agent",
    icon: LayoutDashboard,
  },
  {
    label: "Mes clients",
    href: "/agent/clients",
    icon: Users,
  },
  {
    label: "Mes biens",
    href: "/agent/properties",
    icon: House,
  },
  {
    label: "Recommandations IA",
    href: "/agent/recommendations",
    icon: Sparkles,
  },
  {
    label: "Calendrier & visites",
    href: "/agent/calendar",
    icon: CalendarDays,
  },
  {
    label: "Relances & suivi",
    href: "/agent/follow-ups",
    icon: BellRing,
  },
  {
    label: "Notifications",
    href: "/agent/notifications",
    icon: Bell,
  },
  {
    label: "Mon profil",
    href: "/agent/profile",
    icon: CircleUserRound,
  },
];

export default function AgentShell({
  user,
  children,
}: {
  user: SessionUser;
  children: ReactNode;
}) {
  const pathname = usePathname();

  return (
    <div className="min-h-screen bg-[#F7F7ED]">

      {/* Header */}
      <header className="sticky top-0 z-50 flex h-[64px] items-center bg-[#142D56] px-4 text-white shadow-md sm:px-6">

        {/* Logo */}
        <Link
          href="/agent"
          className="flex w-[215px] shrink-0 items-center gap-2"
        >
          <span className="text-xl font-black tracking-tight">
            IMMO ONE DZ
          </span>
        </Link>

        {/* Search */}
        <div className="hidden max-w-[380px] flex-1 md:block">
          <div className="flex h-9 items-center rounded-lg bg-[#F2F2F2] px-4">
            <input
              type="text"
              placeholder="Search..."
              className="w-full bg-transparent text-xs text-[#142D56] outline-none placeholder:text-gray-400"
            />
            <Search size={17} className="text-[#142D56]" />
          </div>
        </div>

        {/* Right actions */}
        <div className="ml-auto flex items-center gap-3 sm:gap-4">
          <div className="hidden text-right sm:block">
            <p className="max-w-[150px] truncate text-[11px] font-semibold leading-tight text-white">
              {user.displayName}
            </p>
            <p className="text-[9px] leading-tight text-white/60">
              {ROLE_LABEL[user.role]}
            </p>
          </div>

          <Link
            href="/agent/notifications"
            aria-label="Notifications"
            className="relative text-white/70 transition hover:text-white"
          >
            <Bell size={22} />
            <span className="absolute -right-1 -top-1 h-2 w-2 rounded-full bg-[#CBA45C]" />
          </Link>

          <Link
            href="/agent/profile"
            aria-label="Mon profil"
            className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-[#142D56] transition hover:bg-[#EAE5D9]"
          >
            <UserCircle size={27} />
          </Link>

          <LogoutButton className="text-white/80 hover:bg-white/10 hover:text-white" />
        </div>
      </header>

      {/* Main layout */}
      <div className="flex min-h-[calc(100vh-64px)]">

        {/* Sidebar */}
        <aside className="hidden w-[240px] shrink-0 border-r border-[#E5E2D9] bg-white px-3 py-5 md:block">
          <nav className="flex flex-col gap-2">

            {navigation.map((item) => {
              const Icon = item.icon;

              const isActive =
                item.href === "/agent"
                  ? pathname === "/agent"
                  : pathname === item.href ||
                    pathname.startsWith(item.href + "/");

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={isActive ? "page" : undefined}
                  className={`flex min-h-[43px] items-center gap-3 rounded-md px-3 text-sm transition-all duration-200 ${
                    isActive
                      ? "bg-[#142D56] font-bold text-white shadow-sm"
                      : "font-medium text-[#142D56] hover:bg-[#F1F2F5]"
                  }`}
                >
                  <Icon
                    size={21}
                    strokeWidth={isActive ? 2.5 : 2}
                    className={
                      isActive
                        ? "text-[#CBA45C]"
                        : "text-[#142D56]"
                    }
                  />

                  <span>{item.label}</span>
                </Link>
              );
            })}

          </nav>
        </aside>

        {/* Page content */}
        <main className="min-w-0 flex-1">
          {children}
        </main>

      </div>
    </div>
  );
}
