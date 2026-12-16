import { handleMatchingRecommendations } from "@/lib/server/matching";
import { matchingServerDeps } from "@/lib/server/matching-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  return handleMatchingRecommendations(
    matchingServerDeps,
    new URL(request.url),
  );
}
