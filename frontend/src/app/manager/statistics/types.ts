export type Period = "month" | "3months" | "6months" | "year";

export interface StatisticCard {
  id: string;
  label: string;
  value: string;
  description: string;
  highlight?: boolean;
  details: string[];
}

export interface TransactionMonth {
  month: string;
  value: number;
  details: string[];
}

export interface SearchZone {
  name: string;
  count: number;
  percentage: number;
  details: string[];
}

export interface PropertyTypeDemand {
  name: string;
  count: number;
  percentage: number;
  color: string;
  details: string[];
}

export interface AIRecommendation {
  label: string;
  value: number;
  color: string;
}

export interface StatisticsData {
  stats: StatisticCard[];
  transactions: TransactionMonth[];
  zones: SearchZone[];
  propertyTypes: PropertyTypeDemand[];
  recommendations: AIRecommendation[] | null;
  acceptanceRate: number | null;
  periodLabel: string;
}