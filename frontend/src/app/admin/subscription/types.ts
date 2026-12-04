export interface Plan {
  id: string;
  name: string;
  features: string[];
}

export interface UsageItem {
  used: number;
  max: number;
  percent: number;
}

export interface SubscriptionUsage {
  agents: UsageItem;
  biens: UsageItem;
}

export interface Invoice {
  id: number;
  date: string;
  description: string;
  amount: string;
  status: string;
}

export interface SubscriptionData {
  plans: Plan[];
  currentPlanId: string;
  usage: SubscriptionUsage;
  invoices: Invoice[];
}