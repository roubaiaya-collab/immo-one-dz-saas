import { Bell, Search } from "lucide-react";
import { Chango } from "next/font/google";

const chango = Chango({ weight: "400", subsets: ["latin"] });

export default function ManagerNavbar() {
  return (
    <header className="flex h-16 flex-none items-center gap-3 bg-[#122954] px-4 md:h-[73px] md:px-6">
      <span className={`${chango.className} text-lg leading-none whitespace-nowrap text-white md:text-[17px]`}>
        IMMO ONE DZ
      </span>

      <label className="relative ml-4 hidden w-[228px] flex-1 sm:block sm:flex-none md:ml-8 md:w-[228px]">
        <input
          type="search"
          placeholder="Search"
          aria-label="Rechercher"
          className="h-[26px] w-full rounded-full bg-[#D9D9D9] pr-8 pl-3 text-[8px] text-[#122954] outline-none placeholder:text-[#555]"
        />
        <Search size={12} className="absolute top-[7px] right-3 text-[#122954]" />
      </label>

      <div className="ml-auto flex items-center gap-4 md:gap-5">
        <Bell size={16} className="text-white" aria-label="Notifications" />
        <div className="relative">
          <svg width="24" height="24" viewBox="0 0 26 26" aria-label="Profil">
            <circle cx="13" cy="13" r="13" fill="#fff" />
            <circle cx="13" cy="10" r="4.2" fill="#122954" />
            <path d="M5 21c1.5-4 4.5-5.5 8-5.5s6.5 1.5 8 5.5a12 12 0 0 1-16 0z" fill="#122954" />
          </svg>
          <span className="absolute -right-0.5 -bottom-0.5 size-[7px] rounded-full bg-green-500 ring-1 ring-[#122954]" />
        </div>
      </div>
    </header>
  );
}