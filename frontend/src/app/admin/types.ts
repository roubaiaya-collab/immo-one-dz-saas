export type AdminStatIcon =
  | "users"
  | "agents"
  | "buildings"
  | "reports";

export interface AdminStat {
  title: string;
  value: number;
  change: string;
  icon: AdminStatIcon;
}

export interface AdminSummary {
  label: string;
  percentage: number;
  color: "gold" | "navy" | "green";
}

export interface AdminActivity {
  id: string;
  name: string;
  action: string;
  date: string;
  status: "Terminé" | "En attente";
}

export interface AdminDashboardData {
  stats: AdminStat[];
  yearlyBars: number[];
  monthlyBars: number[];
  summary: AdminSummary[];
  activities: AdminActivity[];
}
