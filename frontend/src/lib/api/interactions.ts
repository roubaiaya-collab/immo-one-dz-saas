import type { Client } from "@/app/manager/clients/types";
import type {
  Visit,
  VisitForm,
  VisitStatus,
  VisitType,
} from "@/app/manager/visits/types";

import { allowedVisitStatuses } from "./agent-adapters";

/**
 * Une "tâche de relance" n'a pas de modèle propre côté backend : elle
 * s'appuie sur le statut de suivi existant du client (`À relancer`) et sur
 * les visites de type `Relance`. Ces helpers ne font que lire ces contrats.
 */
export const OPEN_VISIT_STATUSES: readonly VisitStatus[] = [
  "À confirmer",
  "Confirmée",
];

export type InteractionTypeFilter = VisitType | "Tous";

export function isFollowUpDue(client: Client): boolean {
  return client.followUpStatus === "À relancer";
}

export function getFollowUpClients(
  clients: readonly Client[],
): Client[] {
  return clients.filter(isFollowUpDue);
}

export function isOpenVisit(visit: Visit): boolean {
  return OPEN_VISIT_STATUSES.includes(visit.status);
}

function scheduleKey(visit: Visit): string {
  return `${visit.scheduledDate}T${visit.scheduledTime}`;
}

/** Relances planifiées encore ouvertes, de la plus proche à la plus lointaine. */
export function getRelanceTasks(visits: readonly Visit[]): Visit[] {
  return visits
    .filter(
      (visit) =>
        visit.visitType === "Relance" && isOpenVisit(visit),
    )
    .sort((first, second) =>
      scheduleKey(first).localeCompare(scheduleKey(second)),
    );
}

/**
 * Prochaine relance ouverte de chaque client, pour afficher la tâche déjà
 * planifiée à côté du client à relancer.
 */
export function getNextRelanceByClient(
  visits: readonly Visit[],
): Map<string, Visit> {
  const nextByClient = new Map<string, Visit>();

  for (const visit of getRelanceTasks(visits)) {
    if (!nextByClient.has(visit.clientId)) {
      nextByClient.set(visit.clientId, visit);
    }
  }

  return nextByClient;
}

/**
 * Transitions autorisées par VISIT_STATUS_TRANSITIONS, sans le statut
 * courant : ce sont les seules actions proposables dans l'interface.
 */
export function nextVisitStatusActions(
  visit: Visit,
): VisitStatus[] {
  return allowedVisitStatuses(visit.status).filter(
    (status) => status !== visit.status,
  );
}

/** Journal des interactions (toutes les visites), du plus récent au plus ancien. */
export function filterInteractions(
  visits: readonly Visit[],
  options: {
    search?: string;
    visitType?: InteractionTypeFilter;
  } = {},
): Visit[] {
  const query = (options.search ?? "").trim().toLowerCase();
  const visitType = options.visitType ?? "Tous";

  return visits
    .filter((visit) => visitType === "Tous" || visit.visitType === visitType)
    .filter((visit) => {
      if (!query) return true;

      return [
        visit.clientName,
        visit.propertyReference ?? "",
        visit.visitType,
        visit.status,
        visit.notes,
        visit.scheduledDate,
      ]
        .join(" ")
        .toLowerCase()
        .includes(query);
    })
    .sort((first, second) =>
      scheduleKey(second).localeCompare(scheduleKey(first)),
    );
}

/**
 * Formulaire de création d'une relance : seuls les champs du contrat
 * `Visit` sont utilisés, avec le type et le statut par défaut du backend.
 */
export function buildRelanceForm(
  clientId: string,
  scheduledDate: string,
  scheduledTime = "09:00",
  durationMinutes = "30",
): VisitForm {
  return {
    clientId,
    propertyId: "",
    scheduledDate,
    scheduledTime,
    durationMinutes,
    visitType: "Relance",
    status: "À confirmer",
    notes: "",
  };
}
