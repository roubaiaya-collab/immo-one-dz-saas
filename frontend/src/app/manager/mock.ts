
import type { DashboardData } from "./types";

export const MOCK_DASHBOARD: DashboardData = {
  kpis: {
    biensDisponibles: 148,
    biensGeres: 312,
    clientsSuivis: 264,
    nouveauxProspects: 18,
    visitesPrevues: 37,
    relances: 12,
    transactionsMois: 21,
    ventes: 14,
    locations: 7,
  },

  stats: {
    biensEnNegociation: 46,
    biensReserves: 12,
    demandesActives: 93,
    relancesAFaire: 12,
    recoIaAcceptees: 68,
    rapprochements: 143,
  },

  months: [
    { label: "Juin", value: 12 },
    { label: "Juil.", value: 15 },
    { label: "Août", value: 13 },
    { label: "Sept.", value: 19 },
    { label: "Oct.", value: 17 },
    { label: "Nov.", value: 21 },
  ],

  totalTransactions: 97,

  zones: [
    { name: "Alger Centre", percent: 54 },
    { name: "Hydra", percent: 26 },
    { name: "Bab Ezzouar", percent: 22 },
    { name: "Oran - Es Senia", percent: 18 },
  ],

  propertyTypes: [
    { label: "Appartement", percent: 48 },
    { label: "Villa", percent: 27 },
    { label: "Local commercial", percent: 15 },
  ],

  agents: [
    {
      id: "1",
      name: "Karim Sahraoui",
      clients: 34,
      biens: 41,
      visites: 18,
      transactions: 6,
      conversion: 21,
      relances: 12,
    },
    {
      id: "2",
      name: "Meroua Maali",
      clients: 28,
      biens: 36,
      visites: 15,
      transactions: 5,
      conversion: 18,
      relances: 9,
    },
    {
      id: "3",
      name: "Salima Benhalim",
      clients: 41,
      biens: 52,
      visites: 24,
      transactions: 8,
      conversion: 22,
      relances: 14,
    },
    {
      id: "4",
      name: "Mehdi Dellali",
      clients: 19,
      biens: 27,
      visites: 9,
      transactions: 2,
      conversion: 11,
      relances: 6,
    },
  ],

  reports: [
    {
      id: "r1",
      title: "Rapport mensuel des transactions",
      meta: "Novembre 2026 · PDF",
    },
    {
      id: "r2",
      title: "Performance des agents",
      meta: "Novembre 2026 · XLSX",
    },
    {
      id: "r3",
      title: "Activité des biens et visites",
      meta: "Octobre 2026 · PDF",
    },
  ],
};
