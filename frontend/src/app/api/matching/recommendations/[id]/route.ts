import { handleMatchingRecommendation } from "@/lib/server/matching";
import { matchingServerDeps } from "@/lib/server/matching-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function GET(_request: Request, { params }: RouteContext) {
  const { id } = await params;

  return handleMatchingRecommendation(matchingServerDeps, id);
}
