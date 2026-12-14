import { requireRole } from "@/lib/auth/session.server";

import AgentDashboardView from "./AgentDashboardView";

export default async function AgentDashboardPage() {
  const session = await requireRole(["agent"]);

  return <AgentDashboardView agentName={session.user.displayName} />;
}
