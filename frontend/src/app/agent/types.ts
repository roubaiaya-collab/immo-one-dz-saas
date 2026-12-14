import type { VisitStatus } from "@/app/manager/visits/types";

export interface AgentStat {
  id: string;
  label: string;
  value: number;
  icon: "clients" | "visits" | "reminders";
  color: string;
}

export interface DailyProgram {
  id: string;
  time: string;
  title: string;
  client: string;
  status: VisitStatus;
}
