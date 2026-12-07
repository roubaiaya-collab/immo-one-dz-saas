export interface DashboardKpis {
  biensDisponibles: number;
  biensGeres: number;
  clientsSuivis: number;
  nouveauxProspects: number;
  visitesPrevues: number;
  relances: number;
  transactionsMois: number;
  ventes: number;
  locations: number;
}

export interface DashboardStats {
  biensEnNegociation: number;
  biensReserves: number;
  demandesActives: number;
  relancesAFaire: number;
  recoIaAcceptees: number;
  rapprochements: number;
}

export interface MonthData {
  label: string;
  value: number;
}

export interface ZoneData {
  name: string;
  percent: number;
}

export interface PropertyType {
  label: string;
  percent: number;
}

export interface DashboardAgent {
  id: string;
  name: string;
  clients: number;
  biens: number;
  visites: number;
  transactions: number;
  conversion: number;
  relances: number;
}

export interface DashboardReport {
  id: string;
  title: string;
  meta: string;
}

export interface DashboardData {
  kpis: DashboardKpis;
  stats: DashboardStats;
  months: MonthData[];
  totalTransactions: number;
  zones: ZoneData[];
  propertyTypes: PropertyType[];
  agents: DashboardAgent[];
  reports: DashboardReport[];
}
