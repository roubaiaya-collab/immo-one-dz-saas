import { api, delay, USE_MOCKS } from './client';
import { ApiError } from './errors';
import * as mock from './mocks';
import type {
  AdminAnalytics,
  AdminNotification,
  Agency,
  AgencyStatus,
  AgencySubscription,
  Page,
  Plan,
  PlatformCounts,
  SeriesPoint,
  SubscriptionSummary,
} from './types';

export type AgencyAction = 'approve' | 'reject' | 'suspend' | 'reactivate';

/**
 * Capabilities that do not exist in the documented identity-service contract.
 * The UI uses these flags to show an explicit "integration required" notice
 * instead of pretending that data was persisted.
 */
export const ADMIN_CAPABILITIES = {
  createPlan: USE_MOCKS,
  updateAgency: USE_MOCKS,
  manageSubscriptions: USE_MOCKS,
  platformSettings: false,
} as const;

export async function listAgencies(status: AgencyStatus): Promise<Agency[]> {
  if (USE_MOCKS) {
    await delay();
    return mock.getAgencies().filter((a) => a.status === status);
  }
  const page = await api<Page<Agency>>(`/agencies?status=${status}&page_size=200`);
  return page.results;
}

export async function listAllAgencies(): Promise<Agency[]> {
  if (USE_MOCKS) {
    await delay();
    return [...mock.getAgencies()];
  }
  const [pending, active, suspended] = await Promise.all([
    listAgencies('pending'),
    listAgencies('active'),
    listAgencies('suspended'),
  ]);
  return [...pending, ...active, ...suspended];
}

export async function getPlatformCounts(): Promise<PlatformCounts> {
  if (USE_MOCKS) {
    await delay(150);
    return mock.getPlatformCounts();
  }
  // The backend exposes one list endpoint; count per status in parallel.
  const [pending, active, suspended] = await Promise.all([
    listAgencies('pending'),
    listAgencies('active'),
    listAgencies('suspended'),
  ]);
  return {
    pending: pending.length,
    active: active.length,
    suspended: suspended.length,
    total: pending.length + active.length + suspended.length,
  };
}

export async function agencyAction(id: string, action: AgencyAction): Promise<void> {
  if (USE_MOCKS) {
    await delay();
    if (action === 'reject') {
      mock.rejectAgency(id);
      return;
    }
    const next: AgencyStatus = action === 'suspend' ? 'suspended' : 'active';
    mock.setAgencyStatus(id, next);
    return;
  }
  const path = action === 'reactivate' ? 'approve' : action;
  await api(`/agencies/${id}/${path}`, { method: 'POST' });
}

export async function updateAgency(id: string, patch: Partial<Agency>): Promise<Agency> {
  if (USE_MOCKS) {
    await delay();
    return mock.updateAgency(id, patch);
  }
  // No agency update endpoint is documented for the platform administration.
  throw new ApiError(501, 'missing_integration');
}

export async function listPlans(): Promise<Plan[]> {
  if (USE_MOCKS) {
    await delay();
    return mock.getPlans();
  }
  const page = await api<Page<Plan>>('/plans?page_size=50');
  return page.results;
}

export async function savePlan(plan: Plan): Promise<Plan> {
  if (USE_MOCKS) {
    await delay();
    mock.setPlans(mock.getPlans().map((p) => (p.id === plan.id ? plan : p)));
    return plan;
  }
  return api<Plan>(`/plans/${plan.id}`, { method: 'PATCH', body: JSON.stringify(plan) });
}

export async function createPlan(input: Omit<Plan, 'id'>): Promise<Plan> {
  if (USE_MOCKS) {
    await delay();
    return mock.createPlan(input);
  }
  // `POST /plans` is not part of the documented contract yet.
  throw new ApiError(501, 'missing_integration');
}

export async function getAgencySubscriptions(): Promise<AgencySubscription[]> {
  if (USE_MOCKS) {
    await delay();
    return mock.getAgencySubscriptions();
  }
  // No platform subscription-list endpoint is documented yet.
  throw new ApiError(501, 'missing_integration');
}

export async function getSubscriptionSummary(): Promise<SubscriptionSummary> {
  if (USE_MOCKS) {
    await delay(120);
    return mock.getSubscriptionSummary();
  }
  throw new ApiError(501, 'missing_integration');
}

export async function renewSubscription(id: string): Promise<AgencySubscription> {
  if (USE_MOCKS) {
    await delay();
    return mock.renewAgencySubscription(id);
  }
  throw new ApiError(501, 'missing_integration');
}

export async function cancelSubscription(id: string): Promise<AgencySubscription> {
  if (USE_MOCKS) {
    await delay();
    return mock.cancelAgencySubscription(id);
  }
  throw new ApiError(501, 'missing_integration');
}

export async function updateSubscription(
  id: string,
  patch: Pick<AgencySubscription, 'plan_id' | 'plan_name' | 'price' | 'status'>,
): Promise<AgencySubscription> {
  if (USE_MOCKS) {
    await delay();
    return mock.updateAgencySubscription(id, patch);
  }
  throw new ApiError(501, 'missing_integration');
}

function lastMonths(count: number): string[] {
  const months: string[] = [];
  const cursor = new Date();
  cursor.setDate(1);
  for (let index = count - 1; index >= 0; index -= 1) {
    const month = new Date(cursor);
    month.setMonth(month.getMonth() - index);
    months.push(month.toISOString().slice(0, 7));
  }
  return months;
}

/**
 * Analytics are derived from the real agency and plan lists when mocks are
 * disabled. Revenue and subscription series remain estimates because the
 * platform administration service does not expose payment aggregates yet.
 */
export async function getAdminAnalytics(): Promise<AdminAnalytics> {
  if (USE_MOCKS) {
    await delay(220);
    return mock.getAdminAnalytics();
  }

  const [agencies, plans] = await Promise.all([listAllAgencies(), listPlans()]);
  const months = lastMonths(8);
  const priceOf = (planName: string | null) => plans.find((plan) => plan.name === planName)?.price ?? 0;

  const growth: SeriesPoint[] = months.map((key) => ({
    key,
    value: agencies.filter((agency) => agency.created_at.slice(0, 7) === key).length,
  }));

  return {
    totals: {
      agencies: agencies.length,
      activeSubscriptions: agencies.filter((agency) => agency.status === 'active' && agency.plan).length,
      revenue: agencies
        .filter((agency) => agency.status === 'active')
        .reduce((sum, agency) => sum + priceOf(agency.plan), 0),
      pending: agencies.filter((agency) => agency.status === 'pending').length,
    },
    growth,
    revenue: growth.map((point) => ({
      key: point.key,
      value: agencies
        .filter((agency) => agency.created_at.slice(0, 7) === point.key && agency.status === 'active')
        .reduce((sum, agency) => sum + priceOf(agency.plan), 0),
    })),
    plans: plans.map((plan) => ({
      key: plan.id,
      label: plan.name,
      value: agencies.filter((agency) => agency.plan === plan.name).length,
    })),
    subscriptionStatus: [
      { key: 'active', value: agencies.filter((agency) => agency.status === 'active' && agency.plan).length },
      { key: 'pending', value: agencies.filter((agency) => agency.status === 'pending').length },
      { key: 'expired', value: 0 },
      { key: 'suspended', value: agencies.filter((agency) => agency.status === 'suspended').length },
    ],
    subscriptionsAvailable: false,
    revenueAvailable: false,
  };
}

/**
 * Notifications are derived from the same lists the dashboard uses. When the
 * platform administration service ships a notifications endpoint, replace the
 * body of this function with a plain API call.
 */
export async function getAdminNotifications(): Promise<AdminNotification[]> {
  const [agencies, subscriptions] = await Promise.all([
    listAllAgencies(),
    getAgencySubscriptions().catch(() => [] as AgencySubscription[]),
  ]);

  const today = new Date().toISOString().slice(0, 10);
  const soon = new Date();
  soon.setDate(soon.getDate() + 14);
  const soonKey = soon.toISOString().slice(0, 10);

  const pending: AdminNotification[] = agencies
    .filter((agency) => agency.status === 'pending')
    .slice(0, 4)
    .map((agency) => ({
      id: `pending-${agency.id}`,
      kind: 'agency',
      href: '/admin/agencies',
      created_at: agency.created_at,
      agencyName: agency.name,
    }));

  const expiring: AdminNotification[] = subscriptions
    .filter((subscription) => subscription.status === 'active' && subscription.expires_at <= soonKey && subscription.expires_at >= today)
    .slice(0, 3)
    .map((subscription) => ({
      id: `expiring-${subscription.id}`,
      kind: 'subscription',
      href: '/admin/subscriptions',
      created_at: subscription.expires_at,
      agencyName: subscription.agency_name,
      planName: subscription.plan_name,
      expiresAt: subscription.expires_at,
    }));

  return [...pending, ...expiring];
}
