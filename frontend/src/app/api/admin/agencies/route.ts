import { handlePlatformAgencies } from "@/lib/server/platform-agencies";
import { platformAgenciesServerDeps } from "@/lib/server/platform-agencies-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const status = new URL(request.url).searchParams.get("status");

  return handlePlatformAgencies({
    deps: platformAgenciesServerDeps,
    status,
  });
}
