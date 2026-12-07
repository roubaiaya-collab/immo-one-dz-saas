export interface AgentStat {
  id: string;
  label: string;
  value: number;
  icon: "clients" | "visits" | "reminders" | "recommendations";
  color: string;
}

export interface DailyProgram {
  id: number;
  time: string;
  title: string;
  client: string;
  location?: string;
  status: "Confirmée" | "À faire";
}

export interface AgentDashboardData {
  agentName: string;
  stats: AgentStat[];
  program: DailyProgram[];
}