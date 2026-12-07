export type ClientStatus =
  | "En négociation"
  | "En attente"
  | "Satisfait";

export type DemandTransaction = "Achat" | "Location";

export interface Client {
  id: number;
  name: string;
  phone: string;
  agent: string;
  status: ClientStatus;
}

export interface ActiveDemand {
  id: number;
  clientId: number;
  transaction: DemandTransaction;
  propertyType: string;
  city: string;
  budget: number;
  surface: number;
  rooms: number;
}

export interface AvailableProperty {
  id: number;
  ref: string;
  transaction: DemandTransaction;
  propertyType: string;
  city: string;
  price: number;
  surface: number;
  rooms: number;
  status: "Disponible" | "Réservé" | "Vendu" | "Loué";
}

export interface ClientsData {
  clients: Client[];
  demands: ActiveDemand[];
}