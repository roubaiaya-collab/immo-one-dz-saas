export type Status =
  | "Disponible"
  | "Réservé"
  | "En négociation"
  | "Vendu"
  | "Loué"
  | "Archivé";

export type Transaction = "Vente" | "Location";

export interface Property {
  ref: string;
  type: string;
  zone: string;
  transaction: Transaction;
  price: string;
  agent: string;
  status: Status;
}

export interface PropertyForm {
  type: string;
  zone: string;
  transaction: Transaction;
  price: string;
  agent: string;
  status: Status;
}

export interface PropertiesData {
  properties: Property[];
  counts: Record<Status, number>;
}
