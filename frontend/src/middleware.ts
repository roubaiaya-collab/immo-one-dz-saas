import { NextResponse, type NextRequest } from "next/server";

import {
  SESSION_COOKIE,
  getSessionSecret,
  verifySession,
  type SessionPayload,
} from "@/lib/auth/session";
import { canAccessPath, homeForRole, rolesForPath } from "@/lib/auth/roles";

/**
 * Protection des routes côté edge. Ce n'est pas l'autorisation métier :
 * Django reste l'autorité. Ce filtre évite simplement d'afficher une page
 * d'un autre rôle, expose l'accueil public et redirige les visiteurs non
 * connectés vers /login sur les routes privées.
 */
export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const token = request.cookies.get(SESSION_COOKIE)?.value;

  let session: SessionPayload | null = null;
  if (token) {
    try {
      session = await verifySession(token, getSessionSecret());
    } catch {
      session = null;
    }
  }

  const isRootPage = pathname === "/";
  const isLoginPage = pathname === "/login";
  const isRegisterPage = pathname === "/register";

  if (!session) {
    // La page d'accueil publique, la connexion et l'inscription restent
    // accessibles aux visiteurs non connectés.
    if (isRootPage || isLoginPage || isRegisterPage) {
      return NextResponse.next();
    }

    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = "/login";
    loginUrl.search = "";
    if (pathname !== "/") {
      loginUrl.searchParams.set("next", `${pathname}${request.nextUrl.search}`);
    }
    return NextResponse.redirect(loginUrl);
  }

  const home = homeForRole(session.user.role);

  // Un utilisateur connecté n'a pas besoin de la page d'accueil publique,
  // de la connexion ou de l'inscription : il retrouve directement son espace.
  if (isRootPage || isLoginPage || isRegisterPage) {
    return NextResponse.redirect(new URL(home, request.url));
  }

  // Un rôle ne peut pas ouvrir l'espace d'un autre rôle.
  if (rolesForPath(pathname) !== null && !canAccessPath(session.user.role, pathname)) {
    return NextResponse.redirect(new URL(home, request.url));
  }

  return NextResponse.next();
}

export const config = {
  // Les routes /api (BFF) gèrent elles-mêmes la session, et les fichiers
  // statiques ne doivent pas être interceptés.
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico|.*\\..*).*)"],
};
