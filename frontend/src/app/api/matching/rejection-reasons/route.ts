import { handleMatchingRejectionReasons } from "@/lib/server/matching";
import { matchingServerDeps } from "@/lib/server/matching-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  return handleMatchingRejectionReasons(matchingServerDeps);
}
