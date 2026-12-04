export interface OverviewStats {
  clientsSuivis: number;
  nouveauxProspects: number;
  biensGeres: number;
  biensDisponibles: number;
  visitesRealisees: number;
  transactionsConclues: number;
  ventes: number;
  locations: number;
}

export interface Agent {
  id: string;
  name: string;
  clients: number;
  biens: number;
  visites: number;
  transactions: number;
  relances: number;
  conversion: number;
}

export interface FollowUp {
  id: string;
  agentId?: string;
  title: string;
  when: string;
  urgent: boolean;
  status: "pending" | "completed";
  details?: string;
}

export interface AgentsOverview {
  stats: OverviewStats;
  agents: Agent[];
  followUps: FollowUp[];
}

export interface AgentActivity {
  agentId: string;
  agentName: string;
  clients: string[];
  biens: string[];
  visites: string[];
  transactions: string[];
}