export type LandingStat = {
  label: string;
  value: string;
  hint: string;
};

export type LandingTransaction = {
  property: string;
  type: string;
  amount: string;
  status: string;
  tone?: 'done' | 'progress';
};

export type DashboardContent = {
  brand: string;
  brandSub: string;
  role?: string;
  nav: string[];
  greeting: string;
  subtitle: string;
  addProperty: string;
  stats: LandingStat[];
  chartTitle: string;
  chartLegend: string[];
  chartMonths: string[];
  chartSummary: string;
  nextVisit: {
    title: string;
    time: string;
    property: string;
    client: string;
  };
  recentTransactions: string;
  transactions: LandingTransaction[];
};

export type FeatureItem = {
  icon: string;
  title: string;
  description: string;
};

export type BenefitItem = {
  icon: string;
  title: string;
  description: string;
};

export type PlanItem = {
  name: string;
  tagline: string;
  price: string;
  features: string[];
  cta: string;
};

export type FaqItem = {
  question: string;
  answer: string;
};

export type StepItem = {
  number: string;
  title: string;
  description: string;
};
