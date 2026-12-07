export type VisitType =
  | "Visite"
  | "RDV"
  | "Relance"
  | "Réunion";

export interface CalendarEvent {
  id: number;
  title: string;
  subtitle: string;
  day: number;
  startHour: number;
  startMinute: number;
  duration: number;
  type: VisitType;
  color: "navy" | "gold" | "green";
  location?: string;
  client?: string;
}

export interface UpcomingEvent {
  id: number;
  title: string;
  time: string;
  date: string;
  color: "navy" | "gold" | "green";
}

export interface VisitsCalendarData {
  events: CalendarEvent[];
  upcoming: UpcomingEvent[];
}