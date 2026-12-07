import {
  Search,
  Bell,
  UserRound,
  Menu,
} from "lucide-react";

export default function AdminHeader() {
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

      <div className="flex items-center gap-5">
        <button className="relative">
          <Bell size={22} />
          <span className="absolute -right-1 -top-1 h-2.5 w-2.5 rounded-full bg-[#D4A64F]" />
        </button>

        <div className="flex items-center gap-2 border-l border-white/20 pl-4">
          <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#D4B16A] text-[#142D56]">
            <UserRound size={20} />
          </div>

          <div className="hidden sm:block">
            <p className="text-sm font-semibold">Administrateur</p>
            <p className="text-xs text-gray-300">Admin</p>
          </div>
        </div>
      </div>
    </header>
  );
}