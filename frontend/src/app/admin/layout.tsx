import type { ReactNode } from "react";

import { requireRole } from "@/lib/auth/session.server";

import AdminHeader from "./components/AdminHeader";
import AdminSidebar from "./components/AdminSidebar";

export default async function AdminLayout({
  children,
}: {
  children: ReactNode;
}) {
  const session = await requireRole(["super_admin", "admin"]);

  return (
    <div className="min-h-screen bg-[#F7F8FA]">
      <AdminHeader user={session.user} />

      <AdminSidebar />

      <main className="min-h-screen pt-[72px] lg:pl-[255px]">
        <div className="mx-auto max-w-[1600px] p-5 md:p-8">
          {children}
        </div>
      </main>
    </div>
  );
}
