import { handleSubscriptionSimulation } from "@/lib/server/subscription";
import { subscriptionServerDeps } from "@/lib/server/subscription-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function POST(request: Request, { params }: RouteContext) {
  const { id } = await params;
  return handleSubscriptionSimulation(subscriptionServerDeps, id, request);
}
