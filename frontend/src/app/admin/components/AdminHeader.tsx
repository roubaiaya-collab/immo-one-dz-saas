import {
  Search,
  Bell,
  UserRound,
  Menu,
} from "lucide-react";

import LogoutButton from "@/components/auth/LogoutButton";
import { ROLE_LABEL } from "@/lib/auth/roles";
import type { SessionUser } from "@/lib/auth/session";

export default function AdminHeader({ user }: { user: SessionUser }) {
  return (
    <header className="fixed top-0 left-0 right-0 z-50 flex h-[72px] items-center justify-between bg-[#142D56] px-6 text-white shadow-md">
      
      <div className="flex items-center gap-3">
        <button className="lg:hidden">
          <Menu size={23} />
        </button>

        <div className="flex items-center gap-2">
         

          <span className="text-xl font-bold tracking-wide text-white">
              IMMO ONE DZ
          </span>
        </div>
      </div>

      <div className="hidden w-[380px] items-center gap-3 rounded-lg bg-white/10 px-4 py-2.5 md:flex">
        <Search size={19} className="text-gray-300" />
        <input
          type="text"
          placeholder="Rechercher..."
          className="w-full bg-transparent text-sm text-white outline-none placeholder:text-gray-300"
        />
      </div>

      <div className="flex items-center gap-3">
        <button className="relative">
          <Bell size={22} />
          <span className="absolute -right-1 -top-1 h-2.5 w-2.5 rounded-full bg-[#D4A64F]" />
        </button>

        <div className="flex items-center gap-2 border-l border-white/20 pl-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#D4B16A] text-[#142D56]">
            <UserRound size={20} />
          </div>

          <div className="hidden max-w-[170px] sm:block">
            <p className="truncate text-sm font-semibold leading-tight">
              {user.displayName}
            </p>
            <p className="truncate text-xs text-gray-300">
              {ROLE_LABEL[user.role]}
              {user.agency ? ` · ${user.agency.name}` : ""}
            </p>
          </div>
        </div>

        <LogoutButton className="text-white/80 hover:bg-white/10 hover:text-white" />
      </div>
    </header>
  );
}
