export type Status =
  | "Disponible"
  | "Réservé"
  | "En négociation"
  | "Vendu"
  | "Loué"
  | "Archivé";

export type Transaction = "Vente" | "Location";

export interface Property {
  id: string;
  reference: string;
  typeCode: string;
  type: string;
  transactionCode: "sale" | "rent";
  transaction: Transaction;
  price: number;
  address: string;
  city: string;
  zone: string;
  surface: number | null;
  rooms: number | null;
  bedrooms: number | null;
  agent: string | null;
  photoCount: number;
  statusCode: string;
  status: Status;
}

export interface PropertyForm {
  reference: string;
  propertyType: string;
  transactionType: "sale" | "rent";
  price: string;
  address: string;
  city: string;
  zone: string;
  surface: string;
  rooms: string;
  bedrooms: string;
  status: string;
}

export interface PropertiesData {
  properties: Property[];
  counts: Record<Status, number>;
}
