import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { homeForRole } from "@/lib/auth/roles";
import { getSession } from "@/lib/auth/session.server";

import LoginForm from "./LoginForm";

export const metadata: Metadata = {
  title: "Connexion — IMMO ONE DZ",
};

function safeNextPath(value: string | string[] | undefined): string | null {
  if (typeof value !== "string") return null;
  if (!value.startsWith("/") || value.startsWith("//")) return null;
  if (value.includes("\\") || value.length > 200) return null;
  if (!/^\/(admin|manager|agent)(\/|$)/.test(value)) return null;
  return value;
}

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string | string[] }>;
}) {
  const session = await getSession();
  if (session) {
    redirect(homeForRole(session.user.role));
  }

  const params = await searchParams;
  return <LoginForm nextPath={safeNextPath(params.next)} />;
}
