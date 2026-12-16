import { handleSubscriptionOverview, handleSubscriptionPayment } from "@/lib/server/subscription";
import { subscriptionServerDeps } from "@/lib/server/subscription-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  return handleSubscriptionOverview(subscriptionServerDeps);
}

export async function POST(request: Request) {
  return handleSubscriptionPayment(subscriptionServerDeps, request);
}
