export type VisitStatus = "Confirmée" | "À confirmer" | "Terminée" | "Annulée";

export interface AgentVisit {
  id: number;
  clientName: string;
  propertyTitle: string;
  location: string;
  date: string;
  time: string;
  status: VisitStatus;
}

export interface AgentCalendarData {
  visits: AgentVisit[];
}