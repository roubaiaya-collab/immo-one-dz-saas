import { handleSetEmployeeActive } from "@/lib/server/manager-employees";
import { managerEmployeesServerDeps } from "@/lib/server/manager-employees-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function POST(_request: Request, { params }: RouteContext) {
  const { id } = await params;
  return handleSetEmployeeActive(managerEmployeesServerDeps, id, false);
}
