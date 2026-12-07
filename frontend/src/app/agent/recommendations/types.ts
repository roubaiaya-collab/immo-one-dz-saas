export type RecommendationStatus =
  | "Disponible"
  | "Proposée";

export interface AgentRecommendation {
  id: number;
  clientId: number;
  clientName: string;
  propertyId: number;
  propertyTitle: string;
  propertyType: string;
  location: string;
  price: number;
  rooms: number;
  surface: number;
  image: string;
  matchPercentage: number;
  explanation: string;
  status: RecommendationStatus;
}

export interface AgentRecommendationsData {
  total: number;
  recommendations: AgentRecommendation[];
}