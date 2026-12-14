import type { FollowUpStatus } from "@/app/manager/clients/types";
import type {
  Visit,
  VisitForm,
  VisitStatus,
} from "@/app/manager/visits/types";

/**
 * L'agent ne peut modifier que ces deux champs. Le BFF et le backend
 * appliquent la même allowlist ; ce payload ne doit jamais embarquer
 * l'identité, le statut commercial ou les champs d'appartenance.
 */
export function toAgentClientUpdatePayload(
  followUpStatus: FollowUpStatus,
  notes: string,
): Record<string, unknown> {
  return {
    follow_up_status: followUpStatus,
    notes,
  };
}

export function toVisitStatusPayload(
  status: VisitStatus,
): Record<string, unknown> {
  return { status };
}

export function toVisitForm(visit: Visit): VisitForm {
  return {
    clientId: visit.clientId,
    propertyId: visit.propertyId ?? "",
    scheduledDate: visit.scheduledDate,
    scheduledTime: visit.scheduledTime,
    durationMinutes: String(visit.durationMinutes),
    visitType: visit.visitType,
    status: visit.status,
    notes: visit.notes,
  };
}

/**
 * Miroir exact de VISIT_STATUS_TRANSITIONS dans
 * services/property-service/crm/serializers.py. Le backend reste
 * l'autorité : cette table ne fait que masquer les choix impossibles.
 */
const ALLOWED_TRANSITIONS: Record<
  VisitStatus,
  readonly VisitStatus[]
> = {
  "À confirmer": ["À confirmer", "Confirmée", "Annulée"],
  Confirmée: ["Confirmée", "Terminée", "Annulée"],
  Terminée: ["Terminée"],
  Annulée: ["Annulée"],
};

export function allowedVisitStatuses(
  current: VisitStatus,
): readonly VisitStatus[] {
  return ALLOWED_TRANSITIONS[current];
}

export function canTransitionVisitStatus(
  current: VisitStatus,
  next: VisitStatus,
): boolean {
  return ALLOWED_TRANSITIONS[current].includes(next);
}
