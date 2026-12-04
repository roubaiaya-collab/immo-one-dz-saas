export type PropertyStatus =
  | "Disponible"
  | "Réservé"
  | "En négociation"
  | "Vendu"
  | "Loué";

export type PropertyTransaction = "Vente" | "Location";

export interface AgentProperty {
  id: number;
  title: string;
  type: string;
  transaction: PropertyTransaction;
  location: string;
  price: number;
  surface: number;
  rooms: number;
  bedrooms: number;
  image: string;
  status: PropertyStatus;
  description: string;
  dateAdded: string;
  clientName?: string;
}

export interface AgentPropertiesData {
  properties: AgentProperty[];
}