import type { AgentDashboardData } from "./types";

export const MOCK_AGENT_DASHBOARD: AgentDashboardData = {
  agentName: "ikram",

  stats: [
    {
      id: "clients",
      label: "Mes clients",
      value: 24,
      icon: "clients",
      color: "#142D56",
    },
    {
      id: "visits",
      label: "Visites aujourd'hui",
      value: 3,
      icon: "visits",
      color: "#142D56",
    },
    {
      id: "reminders",
      label: "Relances à effectuer",
      value: 5,
      icon: "reminders",
      color: "#CBA45C",
    },
    {
      id: "recommendations",
      label: "Nouvelles recommandations",
      value: 8,
      icon: "recommendations",
      color: "#7627C7",
    },
  ],

  program: [
    {
      id: 1,
      time: "09:30",
      title: "Visite – Appartement F3",
      client: "Sarah B.",
      location: "Hydra",
      status: "Confirmée",
    },
    {
      id: 2,
      time: "11:30",
      title: "Visite – Villa",
      client: "Amine K.",
      location: "Dely Ibrahim",
      status: "Confirmée",
    },
    {
      id: 3,
      time: "14:00",
      title: "Suivi client",
      client: "Yacine M.",
      status: "À faire",
    },
  ],
};