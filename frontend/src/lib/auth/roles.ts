export type UserRole = "super_admin" | "admin" | "manager" | "agent";

/** Page d'accueil de chaque rôle. */
export const ROLE_HOME: Record<UserRole, string> = {
  super_admin: "/super-admin",
  admin: "/admin",
  manager: "/manager",
  agent: "/agent",
};

export const ROLE_LABEL: Record<UserRole, string> = {
  super_admin: "Super administrateur",
  admin: "Administrateur d'agence",
  manager: "Manager",
  agent: "Agent",
};

export function isUserRole(value: unknown): value is UserRole {
  return (
    value === "super_admin" ||
    value === "admin" ||
    value === "manager" ||
    value === "agent"
  );
}

/** Une valeur inattendue renvoie vers la page de connexion. */
export function homeForRole(role: string): string {
  return isUserRole(role) ? ROLE_HOME[role] : "/login";
}

/** Rôles autorisés pour un chemin protégé, ou null si le chemin est public. */
export function rolesForPath(pathname: string): UserRole[] | null {
  if (pathname === "/super-admin" || pathname.startsWith("/super-admin/")) {
    return ["super_admin"];
  }
  if (pathname === "/admin" || pathname.startsWith("/admin/")) {
    return ["admin"];
  }
  if (pathname === "/manager" || pathname.startsWith("/manager/")) {
    return ["manager"];
  }
  if (pathname === "/agent" || pathname.startsWith("/agent/")) {
    return ["agent"];
  }
  return null;
}

export function canAccessPath(role: string, pathname: string): boolean {
  const allowed = rolesForPath(pathname);
  if (allowed === null) return true;
  return isUserRole(role) && allowed.includes(role);
}
