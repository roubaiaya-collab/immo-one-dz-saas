import type { Permission } from "./types";

export let MOCK_PERMISSIONS: Permission[] = [
  {
    id: "biens",
    label: "Gérer les biens immobiliers",
    manager: true,
    agent: true,
  },
  {
    id: "clients",
    label: "Gérer les clients et les demandes",
    manager: true,
    agent: true,
  },
  {
    id: "visites",
    label: "Planifier les visites",
    manager: true,
    agent: true,
  },
  {
    id: "stats",
    label: "Voir les statistiques de l’agence",
    manager: true,
    agent: false,
  },
  {
    id: "activite",
    label: "Suivre l’activité des agents",
    manager: true,
    agent: false,
  },
  {
    id: "employes",
    label: "Gérer les employés",
    manager: false,
    agent: false,
  },
  {
    id: "abonnement",
    label: "Gérer l’abonnement",
    manager: false,
    agent: false,
  },
];

export function updateMockPermissions(
  permissions: Permission[]
): Permission[] {
  MOCK_PERMISSIONS = permissions.map((permission) => ({
    ...permission,
  }));

  return MOCK_PERMISSIONS;
}