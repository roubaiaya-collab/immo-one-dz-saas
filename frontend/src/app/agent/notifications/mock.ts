import type { AgentNotification } from "./types";

export const MOCK_AGENT_NOTIFICATIONS: AgentNotification[] = [
  {
    id: 1,
    title: "Nouvelle visite programmée",
    message:
      "Une visite a été programmée avec Sarah B. pour un appartement F3 à Hydra.",
    date: "Aujourd'hui",
    time: "09:15",
    type: "Visite",
    read: false,
  },
  {
    id: 2,
    title: "Nouveau client ajouté",
    message: "Amine K. a été ajouté à votre liste de clients.",
    date: "Aujourd'hui",
    time: "08:30",
    type: "Client",
    read: false,
  },
  {
    id: 3,
    title: "Nouvelle recommandation IA",
    message:
      "3 nouveaux biens correspondent aux critères de recherche de Yacine M.",
    date: "Hier",
    time: "16:45",
    type: "Bien",
    read: false,
  },
  {
    id: 4,
    title: "Rappel de visite",
    message:
      "N'oubliez pas votre visite prévue demain à 11:30 à Dely Ibrahim.",
    date: "Hier",
    time: "14:20",
    type: "Visite",
    read: true,
  },
  {
    id: 5,
    title: "Mise à jour du système",
    message: "La plateforme Immo One DZ a été mise à jour.",
    date: "20 Nov. 2026",
    time: "10:00",
    type: "Système",
    read: true,
  },
];