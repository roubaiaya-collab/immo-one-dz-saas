"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Building2, ShieldCheck } from "lucide-react";

const menuItems = [
  {
    label: "Agences",
    href: "/super-admin/agencies",
    icon: Building2,
  },
];

export default function SuperAdminSidebar() {
  const pathname = usePathname();

  return (
    <aside className="fixed bottom-0 left-0 top-[72px] z-40 hidden w-[255px] border-r border-gray-200 bg-white px-4 py-7 lg:block">
      <p className="mb-5 px-3 text-xs font-bold uppercase tracking-wider text-gray-400">
        PLATEFORME
      </p>

      <nav className="space-y-2">
        {menuItems.map((item) => {
          const Icon = item.icon;
          const active = pathname.startsWith(item.href);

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
        <div className="flex items-center gap-2 text-[#142D56]">
          <ShieldCheck size={16} />
          <p className="text-sm font-semibold">Super administrateur</p>
        </div>

        <p className="mt-1 text-xs text-gray-500">
          Administration de la plateforme
        </p>
      </div>
    </aside>
  );
}
