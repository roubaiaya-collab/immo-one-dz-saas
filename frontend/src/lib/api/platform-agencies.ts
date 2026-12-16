import { bffRequest } from "./bff-client";

export type AgencyStatus = "pending" | "active" | "suspended";

export type AgencyAction = "approve" | "suspend";

export interface Agency {
  id: string;
  name: string;
  address: string;
  phone: string;
  email: string;
  status: AgencyStatus;
  createdAt: string | null;
}

export const AGENCY_STATUS_LABELS: Record<AgencyStatus, string> = {
  pending: "En attente",
  active: "Active",
  suspended: "Suspendue",
};

export const AGENCY_STATUS_STYLES: Record<AgencyStatus, string> = {
  pending: "bg-amber-50 text-amber-700 border-amber-200",
  active: "bg-green-50 text-green-700 border-green-200",
  suspended: "bg-red-50 text-red-600 border-red-200",
};

export const AGENCY_STATUS_OPTIONS: ReadonlyArray<{
  value: AgencyStatus | "all";
  label: string;
}> = [
  { value: "all", label: "Tous les statuts" },
  { value: "pending", label: "En attente" },
  { value: "active", label: "Active" },
  { value: "suspended", label: "Suspendue" },
];

export interface AgencyActionOption {
  action: AgencyAction;
  label: string;
  description: string;
  variant: "primary" | "danger";
}

/**
 * Seules les transitions portées par les actions Identity sont proposées :
 * `approve` active une agence en attente ou réactive une agence suspendue,
 * `suspend` suspend une agence active.
 */
export function agencyActionFor(
  status: AgencyStatus,
): AgencyActionOption | null {
  if (status === "pending") {
    return {
      action: "approve",
      label: "Approuver",
      description:
        "L'agence et son administrateur pourront se connecter dès l'approbation.",
      variant: "primary",
    };
  }
  if (status === "suspended") {
    return {
      action: "approve",
      label: "Réactiver",
      description:
        "L'agence retrouvera l'accès à la plateforme après réactivation.",
      variant: "primary",
    };
  }
  if (status === "active") {
    return {
      action: "suspend",
      label: "Suspendre",
      description:
        "L'agence ne pourra plus se connecter tant qu'elle reste suspendue.",
      variant: "danger",
    };
  }
  return null;
}

export function filterAgencies(
  agencies: readonly Agency[],
  query: string,
): Agency[] {
  const term = query.trim().toLowerCase();
  if (!term) return [...agencies];

  return agencies.filter((agency) =>
    [agency.name, agency.email, agency.phone, agency.address]
      .filter(Boolean)
      .some((value) => value.toLowerCase().includes(term)),
  );
}

export function filterAgenciesByStatus(
  agencies: readonly Agency[],
  status: AgencyStatus | "all",
): Agency[] {
  if (status === "all") return [...agencies];
  return agencies.filter((agency) => agency.status === status);
}

export function countAgenciesByStatus(
  agencies: readonly Agency[],
): Record<AgencyStatus, number> {
  const counts: Record<AgencyStatus, number> = {
    pending: 0,
    active: 0,
    suspended: 0,
  };

  for (const agency of agencies) {
    if (agency.status in counts) {
      counts[agency.status] += 1;
    }
  }

  return counts;
}

export async function getAgencies(
  status?: AgencyStatus,
): Promise<Agency[]> {
  const query = status ? `?status=${status}` : "";
  const data = await bffRequest<{ agencies: Agency[] }>(
    `/api/admin/agencies${query}`,
  );
  return Array.isArray(data.agencies) ? data.agencies : [];
}

export async function applyAgencyAction(
  id: string,
  action: AgencyAction,
): Promise<Agency> {
  const data = await bffRequest<{ agency: Agency }>(
    `/api/admin/agencies/${id}`,
    {
      method: "POST",
      body: JSON.stringify({ action }),
    },
  );
  return data.agency;
}

/** Abonnement réel d'une agence, lu par le super administrateur. */
export interface AgencySubscription {
  subscribed: boolean;
  plan: {
    code: string;
    name: string;
    price: number;
    maxAgents: number;
    maxProperties: number;
  } | null;
  startedAt: string | null;
  endsAt: string | null;
  activeAgents: number;
}

export async function fetchAgencySubscription(
  id: string,
): Promise<AgencySubscription> {
  const data = await bffRequest<{ subscription: AgencySubscription }>(
    `/api/admin/agencies/${id}/subscription`,
  );
  return data.subscription;
}
