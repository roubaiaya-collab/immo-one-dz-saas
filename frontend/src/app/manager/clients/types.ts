export type ClientStatus =
  | "En négociation"
  | "En attente"
  | "Satisfait";

export type ClientType = "acheteur" | "locataire" | "propriétaire";

export type FollowUpStatus =
  | "Nouveau"
  | "En cours"
  | "À relancer"
  | "Converti";

export interface Client {
  id: string;
  name: string;
  email: string;
  phone: string;
  type: ClientType;
  typeLabel: string;
  status: ClientStatus;
  followUpStatus: FollowUpStatus;
  notes: string;
  agent: string;
}

export interface ClientForm {
  name: string;
  email: string;
  phone: string;
  type: ClientType;
  status: ClientStatus;
  followUpStatus: FollowUpStatus;
  notes: string;
}

export type DemandTransaction = "Vente" | "Location";

export interface ActiveDemand {
  id: string;
  clientId: string;
  clientName: string;
  transaction: DemandTransaction;
  transactionCode: "sale" | "rent";
  propertyType: string;
  propertyTypeLabel: string;
  city: string;
  budget: number;
  surface: number;
  rooms: number;
  notes: string;
}

export interface DemandForm {
  transactionCode: "sale" | "rent";
  propertyType: string;
  city: string;
  budget: string;
  surface: string;
  rooms: string;
  notes: string;
}

export interface AvailableProperty {
  id: string;
  ref: string;
  transaction: DemandTransaction;
  transactionCode: "sale" | "rent";
  propertyType: string;
  propertyTypeLabel: string;
  city: string;
  price: number;
  surface: number;
  rooms: number;
  status: "Disponible";
}

export interface ClientsData {
  clients: Client[];
  demands: ActiveDemand[];
}
