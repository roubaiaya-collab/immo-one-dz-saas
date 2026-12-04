export type ClientType = "Acquéreur" | "Vendeur";

export type ClientStatus =
  | "Nouveau"
  | "En cours"
  | "À relancer"
  | "Converti";

export interface AgentClient {
  id: number;
  name: string;
  email: string;
  phone: string;
  type: ClientType;
  status: ClientStatus;
  location: string;
  budget: string;
  date: string;
}

export interface AgentClientsData {
  clients: AgentClient[];
}