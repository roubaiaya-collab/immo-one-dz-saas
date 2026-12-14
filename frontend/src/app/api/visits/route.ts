import { handleBffRequest } from "@/lib/server/bff";
import { bffServerDeps } from "@/lib/server/bff-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  return handleBffRequest({
    request,
    resource: "visits",
    action: "list",
    deps: bffServerDeps,
  });
}

export async function POST(request: Request) {
  return handleBffRequest({
    request,
    resource: "visits",
    action: "create",
    deps: bffServerDeps,
  });
}
