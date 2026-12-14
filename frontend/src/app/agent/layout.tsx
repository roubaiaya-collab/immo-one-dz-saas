import type { ReactNode } from "react";

import { requireRole } from "@/lib/auth/session.server";

import AgentShell from "./components/AgentShell";

export default async function AgentLayout({
  children,
}: {
  children: ReactNode;
}) {
  const session = await requireRole(["agent"]);

  return <AgentShell user={session.user}>{children}</AgentShell>;
}
