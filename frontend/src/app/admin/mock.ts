import type { AdminDashboardData } from "./types";

export const MOCK_ADMIN_DASHBOARD: AdminDashboardData = {
  stats: [
    {
      title: "Total employés",
      value: 24,
      change: "+12%",
      icon: "users",
    },
    {
      title: "Agents actifs",
      value: 18,
      change: "+8%",
      icon: "agents",
    },
    {
      title: "Biens immobiliers",
      value: 156,
      change: "+15%",
      icon: "buildings",
    },
    {
      title: "Signalements",
      value: 5,
      change: "-2%",
      icon: "reports",
    },
  ],

  yearlyBars: [35, 55, 45, 75, 60, 85, 65, 95, 70, 80, 55, 90],

  monthlyBars: [45, 65, 35, 80, 55, 95, 70, 60, 85, 40, 75, 90],

  summary: [
    {
      label: "Employés actifs",
      percentage: 75,
      color: "gold",
    },
    {
      label: "Biens disponibles",
      percentage: 60,
      color: "navy",
    },
    {
      label: "Demandes traitées",
      percentage: 85,
      color: "green",
    },
  ],

  activities: [
    {
      id: "1",
      name: "Ahmed Benali",
      action: "Nouvel employé ajouté",
      date: "Aujourd'hui, 10:30",
      status: "Terminé",
    },
    {
      id: "2",
      name: "Sara Amrani",
      action: "Modification du profil",
      date: "Aujourd'hui, 09:15",
      status: "Terminé",
    },
    {
      id: "3",
      name: "Mohamed Karim",
      action: "Ajout d'un bien immobilier",
      date: "Hier, 16:45",
      status: "En attente",
    },
    {
      id: "4",
      name: "Lina Haddad",
      action: "Modification des permissions",
      date: "Hier, 14:20",
      status: "Terminé",
    },
    {
      id: "5",
      name: "Yacine Amrane",
      action: "Nouveau signalement reçu",
      date: "Hier, 11:10",
      status: "En attente",
    },
    {
      id: "6",
      name: "Karim Sahraoui",
      action: "Mise à jour d'un bien immobilier",
      date: "20 Nov. 2026, 15:30",
      status: "Terminé",
    },
  ],
};
