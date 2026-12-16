import { errorResponse, INVALID_BODY_MESSAGE } from "@/lib/server/bff-errors";
import {
  handleCreateEmployee,
  handleManagerEmployees,
} from "@/lib/server/manager-employees";
import { managerEmployeesServerDeps } from "@/lib/server/manager-employees-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  return handleManagerEmployees(managerEmployeesServerDeps);
}

export async function POST(request: Request) {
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

  return handleCreateEmployee(managerEmployeesServerDeps, body);
}
