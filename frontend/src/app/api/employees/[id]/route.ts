import { errorResponse, INVALID_BODY_MESSAGE } from "@/lib/server/bff-errors";
import { handleUpdateEmployee } from "@/lib/server/manager-employees";
import { managerEmployeesServerDeps } from "@/lib/server/manager-employees-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function PATCH(request: Request, { params }: RouteContext) {
  const { id } = await params;

  const contentType = request.headers
    .get("content-type")
    ?.split(";")[0]
    ?.trim()
    .toLowerCase();

  if (contentType !== "application/json") {
    return errorResponse(400, INVALID_BODY_MESSAGE);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return errorResponse(400, INVALID_BODY_MESSAGE);
  }

  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return errorResponse(400, INVALID_BODY_MESSAGE);
  }

  return handleUpdateEmployee(managerEmployeesServerDeps, id, body);
}
