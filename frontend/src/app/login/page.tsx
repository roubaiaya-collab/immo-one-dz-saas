import type { Metadata } from "next";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { homeForRole } from "@/lib/auth/roles";
import { getSession } from "@/lib/auth/session.server";
import { LANGUAGE_COOKIE, resolveLanguage } from "@/lib/i18n/language";

import LoginForm from "./LoginForm";
import { getLoginMessages } from "./messages";

async function readLanguage() {
  const store = await cookies();
  return resolveLanguage(store.get(LANGUAGE_COOKIE)?.value);
}

export async function generateMetadata(): Promise<Metadata> {
  const language = await readLanguage();
  return { title: getLoginMessages(language).metaTitle };
}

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

  const [params, language] = await Promise.all([
    searchParams,
    readLanguage(),
  ]);
  return (
    <LoginForm
      nextPath={safeNextPath(params.next)}
      initialLanguage={language}
    />
  );
}
