import { requireRole } from "@/lib/auth/session.server";

import ManagerNavbar from "./components/ManagerNavbar";
import ManagerSidebar from "./components/ManagerSidebar";

export default async function ManagerLayout({ children }: { children: React.ReactNode }) {
  const session = await requireRole(["manager"]);

  return (
    <div className="flex min-h-screen flex-col bg-[#F6F7EC]">
      <ManagerNavbar user={session.user} />
      <div className="flex flex-1 flex-col md:flex-row">
        <ManagerSidebar />
        <div className="min-w-0 flex-1">{children}</div>
      </div>
    </div>
  );
}
