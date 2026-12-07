import type { AgentCalendarData } from "./types";

export const MOCK_AGENT_CALENDAR: AgentCalendarData = {
  visits: [
    {
      id: 1,
      clientName: "Sarah Benali",
      propertyTitle: "Appartement F3",
      location: "Hydra, Alger",
      date: "2026-11-10",
      time: "09:30",
      status: "Confirmée",
    },
    {
      id: 2,
      clientName: "Amine Kaci",
      propertyTitle: "Villa",
      location: "Dely Ibrahim",
      date: "2026-11-10",
      time: "11:00",
      status: "À confirmer",
    },
    {
      id: 3,
      clientName: "Yacine Merabet",
      propertyTitle: "Appartement F4",
      location: "Alger Centre",
      date: "2026-11-12",
      time: "10:00",
      status: "Confirmée",
    },
    {
      id: 4,
      clientName: "Lina Haddad",
      propertyTitle: "Studio",
      location: "Bab Ezzouar",
      date: "2026-11-16",
      time: "14:30",
      status: "Terminée",
    },
  ],
};