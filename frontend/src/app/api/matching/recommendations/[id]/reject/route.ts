import { handleMatchingReject } from "@/lib/server/matching";
import { matchingServerDeps } from "@/lib/server/matching-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function POST(request: Request, { params }: RouteContext) {
  const { id } = await params;

  return handleMatchingReject(matchingServerDeps, id, request);
}
