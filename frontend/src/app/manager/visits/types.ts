export type VisitType =
  | "Visite"
  | "RDV"
  | "Relance"
  | "Réunion";

export type VisitStatus =
  | "À confirmer"
  | "Confirmée"
  | "Terminée"
  | "Annulée";

export interface Visit {
  id: string;
  clientId: string;
  clientName: string;
  propertyId: string | null;
  propertyReference: string | null;
  scheduledDate: string;
  scheduledTime: string;
  durationMinutes: number;
  visitType: VisitType;
  status: VisitStatus;
  notes: string;
}

export interface VisitForm {
  clientId: string;
  propertyId: string;
  scheduledDate: string;
  scheduledTime: string;
  durationMinutes: string;
  visitType: VisitType;
  status: VisitStatus;
  notes: string;
}

export interface VisitOption {
  id: string;
  label: string;
}

export interface VisitOptions {
  clients: VisitOption[];
  properties: VisitOption[];
}
