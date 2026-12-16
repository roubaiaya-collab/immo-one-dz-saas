import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { homeForRole } from "@/lib/auth/roles";
import { getSession } from "@/lib/auth/session.server";

import RegisterForm from "./RegisterForm";

export const metadata: Metadata = {
  title: "Créer un espace agence — IMMO ONE DZ",
  description:
    "Envoyez une demande d'inscription pour votre agence immobilière.",
};

export default async function RegisterPage() {
  const session = await getSession();

  if (session) {
    redirect(homeForRole(session.user.role));
  }

  return <RegisterForm />;
}
