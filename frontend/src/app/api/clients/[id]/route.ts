import { handleBffRequest } from "@/lib/server/bff";
import { bffServerDeps } from "@/lib/server/bff-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function PATCH(request: Request, { params }: RouteContext) {
  const { id } = await params;
  return handleBffRequest({
    request,
    resource: "clients",
    action: "update",
    id,
    deps: bffServerDeps,
  });
}

export async function DELETE(request: Request, { params }: RouteContext) {
  const { id } = await params;
  return handleBffRequest({
    request,
    resource: "clients",
    action: "delete",
    id,
    deps: bffServerDeps,
  });
}
