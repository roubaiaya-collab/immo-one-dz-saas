import { redirect } from "next/navigation";

import { homeForRole } from "@/lib/auth/roles";
import { getSession } from "@/lib/auth/session.server";

export default async function Home() {
  const session = await getSession();
  redirect(session ? homeForRole(session.user.role) : "/login");
}
