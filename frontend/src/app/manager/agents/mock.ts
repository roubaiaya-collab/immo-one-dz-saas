import type {
  AgentsOverview,
  AgentActivity,
} from "./types";

export const MOCK_OVERVIEW: AgentsOverview = {
  stats: {
    clientsSuivis: 264,
    nouveauxProspects: 18,
    biensGeres: 312,
    biensDisponibles: 148,
    visitesRealisees: 74,
    transactionsConclues: 21,
    ventes: 12,
    locations: 9,
  },

  agents: [
    {
      id: "1",
      name: "Ahmed Benali",
      clients: 45,
      biens: 32,
      visites: 18,
      transactions: 7,
      relances: 4,
      conversion: 0,
    },
    {
      id: "2",
      name: "Sarah Mansouri",
      clients: 38,
      biens: 27,
      visites: 15,
      transactions: 5,
      relances: 3,
      conversion: 0,
    },
    {
      id: "3",
      name: "Yacine Haddad",
      clients: 52,
      biens: 41,
      visites: 22,
      transactions: 6,
      relances: 5,
      conversion: 0,
    },
    {
      id: "4",
      name: "Lina Boudiaf",
      clients: 29,
      biens: 19,
      visites: 12,
      transactions: 3,
      relances: 2,
      conversion: 0,
    },
  ],

  followUps: [
    {
      id: "1",
      agentId: "1",
      title: "Rappeler le client pour l'appartement à Hydra",
      when: "Aujourd'hui",
      urgent: true,
      status: "pending",
      details:
        "Contacter le client pour confirmer son intérêt concernant l'appartement à Hydra.",
    },
    {
      id: "2",
      agentId: "2",
      title: "Confirmer la visite avec le client",
      when: "Demain",
      urgent: false,
      status: "pending",
      details:
        "Confirmer la date et l'heure de la prochaine visite.",
    },
    {
      id: "3",
      agentId: "3",
      title: "Envoyer le contrat de location",
      when: "25 nov.",
      urgent: false,
      status: "pending",
      details:
        "Préparer et envoyer le contrat de location au client.",
    },
  ],
};

export const MOCK_ACTIVITY: Record<string, AgentActivity> = {
  "1": {
    agentId: "1",
    agentName: "Ahmed Benali",
    clients: ["Client : Mohamed K.", "Client : Amine B."],
    biens: ["Appartement F3 - Hydra", "Villa - Alger Centre"],
    visites: [
      "Visite effectuée - 20 nov.",
      "Visite programmée - 24 nov.",
    ],
    transactions: ["Vente appartement - 18 nov."],
  },

  "2": {
    agentId: "2",
    agentName: "Sarah Mansouri",
    clients: ["Client : Samira A.", "Client : Karim D."],
    biens: ["Appartement F4 - Bab Ezzouar"],
    visites: ["Visite effectuée - 21 nov."],
    transactions: ["Location appartement - 19 nov."],
  },

  "3": {
    agentId: "3",
    agentName: "Yacine Haddad",
    clients: ["Client : Sofiane M.", "Client : Nadia R."],
    biens: ["Villa - Boumerdes", "Appartement - Alger"],
    visites: ["Visite effectuée - 22 nov."],
    transactions: ["Vente villa - 15 nov."],
  },

  "4": {
    agentId: "4",
    agentName: "Lina Boudiaf",
    clients: ["Client : Amel T."],
    biens: ["Studio - Oran"],
    visites: ["Visite effectuée - 20 nov."],
    transactions: [],
  },
};

export function emptyActivity(
  id: string,
  name: string
): AgentActivity {
  return {
    agentId: id,
    agentName: name,
    clients: [],
    biens: [],
    visites: [],
    transactions: [],
  };
}