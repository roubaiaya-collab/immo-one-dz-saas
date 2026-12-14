import { NextResponse } from "next/server";

import {
  IdentityError,
  fetchIdentityProfile,
  loginWithIdentity,
  toSessionUser,
} from "@/lib/auth/identity";
import { getSessionSecret } from "@/lib/auth/session";
import { setSessionCookie } from "@/lib/auth/session.server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface LoginBody {
  identifier?: unknown;
  password?: unknown;
}

export async function POST(request: Request) {
  try {
    getSessionSecret();
  } catch {
    return NextResponse.json(
      {
        error:
          "Configuration serveur incomplète : SESSION_SECRET est absent. " +
          "Copiez frontend/.env.example vers frontend/.env.local.",
      },
      { status: 500 },
    );
  }

  let body: LoginBody;
  try {
    body = (await request.json()) as LoginBody;
  } catch {
    return NextResponse.json(
      { error: "Requête invalide." },
      { status: 400 },
    );
  }

  const identifier =
    typeof body.identifier === "string" ? body.identifier.trim() : "";
  const password = typeof body.password === "string" ? body.password : "";

  if (!identifier || !password) {
    return NextResponse.json(
      { error: "Adresse e-mail et mot de passe requis." },
      { status: 400 },
    );
  }
  if (identifier.length > 254 || password.length > 256) {
    return NextResponse.json(
      { error: "Identifiants invalides." },
      { status: 400 },
    );
  }

  try {
    const tokens = await loginWithIdentity(identifier, password);
    const profile = await fetchIdentityProfile(tokens.access);
    const user = toSessionUser(profile);

    // Le rôle vient uniquement de la réponse signée d'Identity.
    await setSessionCookie(user, tokens);

    return NextResponse.json({ user });
  } catch (error) {
    if (error instanceof IdentityError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status },
      );
    }

    return NextResponse.json(
      { error: "Connexion impossible pour le moment." },
      { status: 500 },
    );
  }
}
