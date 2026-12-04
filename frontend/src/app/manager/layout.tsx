import ManagerNavbar from "./components/ManagerNavbar";
import ManagerSidebar from "./components/ManagerSidebar";

export default function ManagerLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-[#F6F7EC]">
      <ManagerNavbar />
      <div className="flex flex-1 flex-col md:flex-row">
        <ManagerSidebar />
        <div className="min-w-0 flex-1">{children}</div>
      </div>
    </div>
  );
}