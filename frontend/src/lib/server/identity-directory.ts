import { fetchAgencyEmployees } from "@/lib/auth/identity";
import type { UserRole } from "@/lib/auth/roles";
import type { SessionUser } from "@/lib/auth/session";

const FALLBACK_NAME = "Agent";
const DEFAULT_TIMEOUT_MS = 1_500;

function directoryTimeoutMs(): number {
  const parsed = Number(process.env.IDENTITY_DIRECTORY_TIMEOUT_MS);
  return Number.isFinite(parsed) && parsed > 0
    ? parsed
    : DEFAULT_TIMEOUT_MS;
}

function displayName(
  firstName: string,
  lastName: string,
  username: string,
): string {
  return (
    [firstName, lastName].filter(Boolean).join(" ").trim() ||
    username ||
    FALLBACK_NAME
  );
}

/**
 * Résout au plus une fois les noms d'affichage de l'agence. Toute erreur
 * d'annuaire est ignorée : le chargement des données métier ne doit jamais
 * dépendre de cette résolution.
 */
export async function resolveDisplayNames(
  accessToken: string,
  ids: Iterable<string | null | undefined>,
  role: UserRole,
  self: SessionUser,
): Promise<Map<string, string>> {
  const uniqueIds = new Set<string>();
  for (const id of ids) {
    if (id) uniqueIds.add(id);
  }

  const names = new Map<string, string>();
  if (uniqueIds.size === 0) return names;

  if (uniqueIds.has(self.id)) {
    names.set(
      self.id,
      self.displayName || self.username || FALLBACK_NAME,
    );
  }

  // Identity réserve l'annuaire aux admins et managers.
  if (role === "agent") return names;

  try {
    const employees = await fetchAgencyEmployees(
      accessToken,
      directoryTimeoutMs(),
    );
    for (const employee of employees) {
      if (!uniqueIds.has(employee.id)) continue;
      names.set(
        employee.id,
        displayName(
          employee.first_name,
          employee.last_name,
          employee.username,
        ),
      );
    }
  } catch {
    // Best effort : les mappers appliquent le libellé générique.
  }

  return names;
}
