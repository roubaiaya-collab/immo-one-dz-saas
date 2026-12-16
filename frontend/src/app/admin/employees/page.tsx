import { requireRole } from "@/lib/auth/session.server";

import EmployeesClient from "./EmployeesClient";

export default async function EmployeesPage() {
  const session = await requireRole(["admin"]);

  return <EmployeesClient currentUserId={session.user.id} />;
}
