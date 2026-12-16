import type { ReactNode } from "react";

import AdminHeader from "@/app/admin/components/AdminHeader";
import { requireRole } from "@/lib/auth/session.server";

import SuperAdminSidebar from "./components/SuperAdminSidebar";

export default async function SuperAdminLayout({
  children,
}: {
  children: ReactNode;
}) {
  const session = await requireRole(["super_admin"]);

  return (
    <div className="min-h-screen bg-[#F7F8FA]">
      <AdminHeader user={session.user} />

      <SuperAdminSidebar />

      <main className="min-h-screen pt-[72px] lg:pl-[255px]">
        <div className="mx-auto max-w-[1600px] p-5 md:p-8">
          {children}
        </div>
      </main>
    </div>
  );
}
