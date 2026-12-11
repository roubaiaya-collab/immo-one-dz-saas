import type { ReactNode } from "react";
import AdminHeader from "./components/AdminHeader";
import AdminSidebar from "./components/AdminSidebar";

export default function AdminLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <div className="min-h-screen bg-[#F7F8FA]">
      <AdminHeader />

      <AdminSidebar />

      <main className="min-h-screen pt-[72px] lg:pl-[255px]">
        <div className="mx-auto max-w-[1600px] p-5 md:p-8">
          {children}
        </div>
      </main>
    </div>
  );
}