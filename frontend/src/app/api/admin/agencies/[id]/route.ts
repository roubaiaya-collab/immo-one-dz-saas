import {
  errorResponse,
  INVALID_BODY_MESSAGE,
} from "@/lib/server/bff-errors";
import { handlePlatformAgencies } from "@/lib/server/platform-agencies";
import { platformAgenciesServerDeps } from "@/lib/server/platform-agencies-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function POST(request: Request, { params }: RouteContext) {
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

  const action = (body as { action?: unknown }).action;

  return handlePlatformAgencies({
    deps: platformAgenciesServerDeps,
    id,
    action: typeof action === "string" ? action : null,
  });
}
