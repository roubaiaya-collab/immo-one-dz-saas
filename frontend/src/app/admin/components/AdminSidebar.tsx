
"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Users,
  ShieldCheck,
  Building2,
  CreditCard,
  Flag,
} from "lucide-react";

const menuItems = [
  {
    label: "Tableau de bord",
    href: "/admin",
    icon: LayoutDashboard,
  },
  {
    label: "Employés",
    href: "/admin/employees",
    icon: Users,
  },
  {
    label: "Rôles et permissions",
    href: "/admin/roles",
    icon: ShieldCheck,
  },
  {
    label: "Profil de l'agence",
    href: "/admin/profile",
    icon: Building2,
  },
  {
    label: "Abonnement",
    href: "/admin/subscription",
    icon: CreditCard,
  },
  {
    label: "Signalements",
    href: "/admin/reports",
    icon: Flag,
  },
];

export default function AdminSidebar() {
  const pathname = usePathname();

  return (
    <aside className="fixed bottom-0 left-0 top-[72px] z-40 hidden w-[255px] border-r border-gray-200 bg-white px-4 py-7 lg:block">
      <p className="mb-5 px-3 text-xs font-bold uppercase tracking-wider text-gray-400">
        MENU PRINCIPAL
      </p>

      <nav className="space-y-2">
        {menuItems.map((item) => {
          const Icon = item.icon;

          const active =
            item.href === "/admin"
              ? pathname === "/admin"
              : pathname.startsWith(item.href);

          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex items-center gap-3 rounded-lg px-3 py-3 text-sm font-medium transition ${
                active
                  ? "bg-[#142D56] text-white shadow-sm"
                  : "text-gray-600 hover:bg-[#F7F5EF] hover:text-[#142D56]"
              }`}
            >
              <Icon size={19} />
              <span>{item.label}</span>

              {active && (
                <span className="ml-auto h-2 w-2 rounded-full bg-[#D4B16A]" />
              )}
            </Link>
          );
        })}
      </nav>

      <div className="absolute bottom-6 left-4 right-4 rounded-xl bg-[#F7F5EF] p-4">
        <p className="text-sm font-semibold text-[#142D56]">
          IMMO ONE DZ
        </p>
        <p className="mt-1 text-xs text-gray-500">
          Espace administration
        </p>
      </div>
    </aside>
  );
}