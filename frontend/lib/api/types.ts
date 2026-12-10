// Shared API types for the super-admin console.
// These mirror the contract agreed with the identity service.
// When the backend publishes openapi.yaml, replace them with openapi-typescript output.
import type { SessionUser } from '@/lib/auth/session';

export type { SessionUser };

export type AgencyStatus = 'pending' | 'active' | 'suspended';

export type Agency = {
  id: string;
  name: string;
  city: string;
  email: string;
  phone: string;
  status: AgencyStatus;
  plan: string | null;
  /** Main contact person when the identity service exposes it. */
  manager_name?: string | null;
  /** Data URL in mock mode, absolute URL from the backend in real mode. */
  logo_url?: string | null;
  created_at: string;
};

export type Plan = {
  id: string;
  name: string;
  price: number;
  max_agents: number | null;
  max_properties: number | null;
  description?: string;
  /**
   * Optional frontend extensions. The identity service currently exposes
   * price, agent and property limits only; the other fields are stored by the
   * mock layer and must be confirmed with the backend contract.
   */
  max_users?: number | null;
  duration_months?: number;
  features?: string[];
  active?: boolean;
  currency?: string;
};

export type PaymentStatus = 'pending' | 'paid' | 'failed';

export type LoginResult = {
  access: string;
  refresh: string;
  user: SessionUser;
};

export type PlatformCounts = {
  total: number;
  pending: number;
  active: number;
  suspended: number;
};

export type Page<T> = {
  page: number;
  page_size: number;
  count: number;
  results: T[];
};

// ---- Super-admin analytics and subscriptions ------------------------------
// The identity service exposes agencies and plans. Agency subscription rows and
// monthly series are derived by the mock layer / frontend until the platform
// administration service publishes dedicated endpoints.

export type AgencySubscriptionStatus = 'active' | 'pending' | 'expired' | 'suspended';

export type AgencySubscription = {
  id: string;
  agency_id: string;
  agency_name: string;
  plan_id: string;
  plan_name: string;
  started_at: string;
  expires_at: string;
  /** Monthly plan price in DZD. */
  price: number;
  payment_status: PaymentStatus;
  status: AgencySubscriptionStatus;
};

export type SeriesPoint = {
  /** `YYYY-MM` month key. */
  key: string;
  value: number;
};

export type DistributionSlice = {
  key: string;
  label: string;
  value: number;
};

export type AdminAnalytics = {
  totals: {
    agencies: number;
    activeSubscriptions: number;
    revenue: number;
    pending: number;
  };
  growth: SeriesPoint[];
  revenue: SeriesPoint[];
  plans: DistributionSlice[];
  subscriptionStatus: Array<{ key: AgencySubscriptionStatus; value: number }>;
  /** True when subscription rows come from a real endpoint. */
  subscriptionsAvailable: boolean;
  /** True when revenue can be computed from real data. */
  revenueAvailable: boolean;
};

export type SubscriptionSummary = {
  total: number;
  active: number;
  pending: number;
  expired: number;
  suspended: number;
  monthlyRevenue: number;
};

export type AdminNotification = {
  id: string;
  kind: 'agency' | 'subscription' | 'system';
  href: string;
  created_at: string;
  agencyName?: string;
  planName?: string;
  expiresAt?: string;
};
