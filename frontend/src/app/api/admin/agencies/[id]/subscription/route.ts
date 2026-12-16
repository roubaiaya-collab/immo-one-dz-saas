import { handlePlatformAgencySubscription } from "@/lib/server/platform-agencies";
import { platformAgencySubscriptionServerDeps } from "@/lib/server/platform-agencies-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function GET(_request: Request, { params }: RouteContext) {
  const { id } = await params;

  return handlePlatformAgencySubscription({
    deps: platformAgencySubscriptionServerDeps,
    id,
  });
}
