"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Manrope } from "next/font/google";

const manrope = Manrope({ weight: ["600", "700"], subsets: ["latin"] });

const ITEMS = [
  { label: "Dashboard", href: "/manager" },
  { label: "Suivi des agents", href: "/manager/agents" },
  { label: "Statistiques", href: "/manager/statistics" },
  { label: "Biens immobiliers", href: "/manager/properties" },
  { label: "Clients et demandes", href: "/manager/clients" },
  { label: "Recommandations IA", href: "/manager/recommendations" },
  { label: "Visites et calendrier", href: "/manager/visits" },
  { label: "Interactions et tâches", href: "/manager/interactions" },
];

export default function ManagerSidebar() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Navigation manager"
      className={`${manrope.className} flex w-full flex-none gap-1 overflow-x-auto bg-[#F4F4F4] p-2 md:w-[177px] md:flex-col md:gap-[10px] md:overflow-visible md:px-[8px] md:pt-[14px] md:pb-0`}
    >
      {ITEMS.map(({ label, href }) => {
        const active = pathname === href;
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={`flex h-[34px] items-center rounded-[5px] px-[14px] text-sm font-bold whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[#AD833C] ${
              active
                ? "bg-[#122954] text-white"
                : "text-[#555] hover:bg-[#EAEAEA]"
            }`}
          >
            {label}
          </Link>
        );
      })}
    </nav>
  );
}