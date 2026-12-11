// In-memory + localStorage-persisted mock backend used while the identity
// service is being built. Components never touch this file directly: they go
// through lib/api/*. Switch mocks off with NEXT_PUBLIC_USE_MOCKS=false.
import { ApiError } from './errors';
import type {
  AdminAnalytics,
  Agency,
  AgencyStatus,
  AgencySubscription,
  AgencySubscriptionStatus,
  Plan,
  PlatformCounts,
  SubscriptionSummary,
} from './types';

// Bumped when the seed changes so older demo storage is discarded cleanly.
const STORAGE_KEY = 'immo.mock.db.v3';

type Db = {
  seq: number;
  agencies: Agency[];
  plans: Plan[];
  subscriptions: AgencySubscription[];
};

function isoDate(offsetDays = 0) {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return d.toISOString().slice(0, 10);
}

function addMonths(date: Date, months: number) {
  const d = new Date(date);
  d.setMonth(d.getMonth() + months);
  return d.toISOString().slice(0, 10);
}

function seedPlans(): Plan[] {
  return [
    {
      id: 'p1',
      name: 'Starter',
      price: 4900,
      max_agents: 5,
      max_properties: 500,
      max_users: 1,
      duration_months: 1,
      description: 'Pour les petites agences qui démarrent.',
      features: [
        'Gestion des clients',
        'Gestion des biens',
        '1 utilisateur',
        'Statistiques basiques',
        'Accès API basic',
      ],
      active: true,
      currency: 'DZD',
    },
    {
      id: 'p2',
      name: 'Pro',
      price: 14900,
      max_agents: 30,
      max_properties: 5000,
      max_users: 3,
      duration_months: 1,
      description: 'Pour les agences en croissance.',
      features: [
        'Gestion des clients',
        'Gestion des biens',
        '3 utilisateurs',
        'Statistiques avancées',
        'Accès API selon conditions',
      ],
      active: true,
      currency: 'DZD',
    },
    {
      id: 'p3',
      name: 'Enterprise',
      price: 39900,
      max_agents: null,
      max_properties: null,
      max_users: 5,
      duration_months: 12,
      description: 'Sans limite, pour les grands réseaux.',
      features: [
        'Gestion des clients',
        'Gestion des biens',
        '5 utilisateurs',
        'Statistiques avancées',
        'Accès API inclus',
        'Support prioritaire',
      ],
      active: true,
      currency: 'DZD',
    },
  ];
}

function seedAgencies(): Agency[] {
  return [
    { id: 'a1', name: 'Atlas Immobilier', city: 'Alger', email: 'contact@atlas.dz', phone: '0550 11 22 33', status: 'pending', plan: 'Starter', manager_name: 'Amine Khelifi', created_at: '2026-12-01' },
    { id: 'a2', name: 'Médina Home', city: 'Oran', email: 'info@medina.dz', phone: '0661 44 55 66', status: 'pending', plan: 'Pro', manager_name: 'Sofia Benali', created_at: '2026-12-02' },
    { id: 'a3', name: 'Sahara Estate', city: 'Constantine', email: 'hello@sahara.dz', phone: '0770 77 88 99', status: 'active', plan: 'Pro', manager_name: 'Meriem Bennani', created_at: '2026-11-20' },
    { id: 'a4', name: 'Kasbah Immo', city: 'Blida', email: 'kasbah@immo.dz', phone: '0555 00 11 22', status: 'active', plan: 'Starter', manager_name: 'Rachid Mansouri', created_at: '2026-11-18' },
    { id: 'a5', name: 'Tell Properties', city: 'Sétif', email: 'tell@prop.dz', phone: '0698 12 12 12', status: 'suspended', plan: 'Starter', manager_name: 'Nabil Cherif', created_at: '2026-11-10' },
    { id: 'a6', name: 'Numidia Realty', city: 'Annaba', email: 'contact@numidia.dz', phone: '0771 33 44 55', status: 'active', plan: 'Enterprise', manager_name: 'Lamia Boudjema', created_at: '2026-10-12' },
    { id: 'a7', name: 'Hoggar Habitat', city: 'Tamanrasset', email: 'hello@hoggar.dz', phone: '0559 66 77 88', status: 'active', plan: 'Pro', manager_name: 'Yacine Haddad', created_at: '2026-09-08' },
    { id: 'a8', name: 'Casbah Living', city: 'Alger', email: 'contact@casbah-living.dz', phone: '0662 10 20 30', status: 'active', plan: 'Starter', manager_name: 'Nadia Sadi', created_at: '2026-08-05' },
    { id: 'a9', name: 'Orania Estates', city: 'Oran', email: 'sales@orania.dz', phone: '0772 55 44 33', status: 'active', plan: 'Pro', manager_name: 'Karim Belkacem', created_at: '2026-07-21' },
    { id: 'a10', name: 'Aurès Immo', city: 'Batna', email: 'contact@aures.dz', phone: '0551 77 66 55', status: 'active', plan: 'Starter', manager_name: 'Samir Lounis', created_at: '2026-06-14' },
    { id: 'a11', name: 'Mzab Properties', city: 'Ghardaïa', email: 'hello@mzab.dz', phone: '0663 88 99 00', status: 'active', plan: 'Enterprise', manager_name: 'Amina Hadj', created_at: '2026-05-09' },
    { id: 'a12', name: 'Chelif Homes', city: 'Chlef', email: 'contact@chelif.dz', phone: '0773 22 11 00', status: 'active', plan: 'Pro', manager_name: 'Omar Zerrouki', created_at: '2026-04-17' },
    { id: 'a13', name: 'Riad Immobilier', city: 'Tlemcen', email: 'info@riad.dz', phone: '0554 99 88 77', status: 'pending', plan: 'Pro', manager_name: 'Sara Bouzid', created_at: '2026-12-04' },
    { id: 'a14', name: 'Sahel Agency', city: 'Béjaïa', email: 'contact@sahel.dz', phone: '0664 33 22 11', status: 'active', plan: 'Starter', manager_name: 'Lyes Amrani', created_at: '2026-10-29' },
    { id: 'a15', name: 'Tassili Estates', city: 'Djanet', email: 'hello@tassili.dz', phone: '0774 44 55 66', status: 'suspended', plan: 'Pro', manager_name: 'Farid Belaid', created_at: '2026-03-11' },
    { id: 'a16', name: 'El Bahia Immo', city: 'Mostaganem', email: 'info@elbahia.dz', phone: '0556 12 34 56', status: 'active', plan: 'Starter', manager_name: 'Inès Meziane', created_at: '2026-09-27' },
  ];
}

function seedSubscriptions(agencies: Agency[], plans: Plan[]): AgencySubscription[] {
  const today = new Date();
  return agencies.map((agency, index) => {
    const plan = plans.find((p) => p.name === agency.plan) ?? plans[index % plans.length];
    const expired = agency.id === 'a10';
    const status: AgencySubscriptionStatus = expired
      ? 'expired'
      : agency.status === 'pending'
        ? 'pending'
        : agency.status === 'suspended'
          ? 'suspended'
          : 'active';

    const expires = new Date(today);
    if (status === 'active' || status === 'pending') {
      expires.setMonth(expires.getMonth() + (plan.duration_months ?? 1));
    } else {
      expires.setDate(expires.getDate() - 12);
    }

    return {
      id: `sub-${agency.id}`,
      agency_id: agency.id,
      agency_name: agency.name,
      plan_id: plan.id,
      plan_name: plan.name,
      started_at: agency.created_at,
      expires_at: expires.toISOString().slice(0, 10),
      price: plan.price,
      payment_status: status === 'pending' ? 'pending' : status === 'expired' ? 'failed' : 'paid',
      status,
    };
  });
}

function seed(): Db {
  const plans = seedPlans();
  const agencies = seedAgencies();
  const subscriptions = seedSubscriptions(agencies, plans);

  return {
    seq: 200,
    plans,
    agencies,
    subscriptions,
  };
}

let db: Db = seed();
let hydrated = false;

/** Guard against stale or hand-edited storage from an older schema. */
function isDb(value: unknown): value is Db {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Partial<Db>;
  return (
    typeof candidate.seq === 'number' &&
    Array.isArray(candidate.agencies) &&
    Array.isArray(candidate.plans) &&
    Array.isArray(candidate.subscriptions)
  );
}

function ready(): Db {
  if (!hydrated && typeof window !== 'undefined') {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed: unknown = JSON.parse(raw);
        if (isDb(parsed)) db = parsed;
        else window.localStorage.removeItem(STORAGE_KEY);
      }
    } catch {
      // Ignore corrupted storage and keep the seed.
    }
  }
  hydrated = true;
  return db;
}

function commit() {
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
    } catch {
      // Storage may be unavailable (private mode); the in-memory db still works.
    }
  }
}

function nextId(prefix: string) {
  db.seq += 1;
  return `${prefix}${db.seq}`;
}

function monthKey(value: string) {
  return value.slice(0, 7);
}

export function resetMockDb() {
  db = seed();
  hydrated = true;
  commit();
}

// ---- Agencies -------------------------------------------------------------

export function getAgencies(): Agency[] {
  return ready().agencies;
}

export function setAgencies(list: Agency[]) {
  ready().agencies = list;
  commit();
}

export function getPlatformCounts(): PlatformCounts {
  const list = ready().agencies;
  return {
    total: list.length,
    pending: list.filter((a) => a.status === 'pending').length,
    active: list.filter((a) => a.status === 'active').length,
    suspended: list.filter((a) => a.status === 'suspended').length,
  };
}

export function updateAgency(id: string, patch: Partial<Agency>): Agency {
  const store = ready();
  const existing = store.agencies.find((a) => a.id === id);
  if (!existing) throw new ApiError(404, 'not_found');

  const updated: Agency = { ...existing, ...patch, id: existing.id };
  store.agencies = store.agencies.map((a) => (a.id === id ? updated : a));

  if (patch.plan !== undefined) {
    const plan = store.plans.find((p) => p.name === patch.plan);
    store.subscriptions = store.subscriptions.map((subscription) =>
      subscription.agency_id === id
        ? {
            ...subscription,
            plan_id: plan?.id ?? subscription.plan_id,
            plan_name: plan?.name ?? subscription.plan_name,
            price: plan?.price ?? subscription.price,
            agency_name: updated.name,
          }
        : subscription,
    );
  } else {
    store.subscriptions = store.subscriptions.map((subscription) =>
      subscription.agency_id === id ? { ...subscription, agency_name: updated.name } : subscription,
    );
  }

  commit();
  return updated;
}

function subscriptionStatusForAgency(status: AgencyStatus): AgencySubscriptionStatus {
  return status === 'pending' ? 'pending' : status === 'suspended' ? 'suspended' : 'active';
}

export function setAgencyStatus(id: string, status: AgencyStatus) {
  const store = ready();
  const agency = store.agencies.find((a) => a.id === id);
  if (!agency) throw new ApiError(404, 'not_found');

  store.agencies = store.agencies.map((a) => (a.id === id ? { ...a, status } : a));
  store.subscriptions = store.subscriptions.map((subscription) =>
    subscription.agency_id === id
      ? {
          ...subscription,
          status: subscriptionStatusForAgency(status),
          payment_status: status === 'pending' ? 'pending' : subscription.payment_status,
        }
      : subscription,
  );
  commit();
}

export function rejectAgency(id: string) {
  const store = ready();
  store.agencies = store.agencies.filter((a) => a.id !== id);
  store.subscriptions = store.subscriptions.filter((s) => s.agency_id !== id);
  commit();
}

export type AgencyRegistrationInput = {
  agency_name: string;
  agency_email: string;
  phone: string;
  city: string;
  address?: string;
  manager_name: string;
  admin_email: string;
  plan_name: string;
};

export function createAgencyRegistration(input: AgencyRegistrationInput): Agency {
  const store = ready();
  const name = input.agency_name.trim();
  const email = (input.agency_email || input.admin_email).trim().toLowerCase();
  const managerName = input.manager_name.trim();
  const city = input.city.trim();
  const phone = input.phone.trim();

  if (!name || !email || !managerName || !city || !phone) {
    throw new ApiError(400, 'validation_error');
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new ApiError(400, 'invalid_email');
  }
  if (store.agencies.some((a) => a.email.trim().toLowerCase() === email || a.name.trim().toLowerCase() === name.toLowerCase())) {
    throw new ApiError(409, 'agency_already_exists');
  }

  const plan = store.plans.find((p) => p.name.toLowerCase() === input.plan_name.trim().toLowerCase()) ?? store.plans[0];
  const now = isoDate();
  const agency: Agency = {
    id: nextId('a'),
    name,
    city,
    email,
    phone,
    status: 'pending',
    plan: plan?.name ?? input.plan_name,
    manager_name: managerName,
    created_at: now,
  };
  store.agencies = [agency, ...store.agencies];

  if (plan) {
    const subscription: AgencySubscription = {
      id: nextId('sub-'),
      agency_id: agency.id,
      agency_name: agency.name,
      plan_id: plan.id,
      plan_name: plan.name,
      started_at: now,
      expires_at: addMonths(new Date(), plan.duration_months ?? 1),
      price: plan.price,
      payment_status: 'pending',
      status: 'pending',
    };
    store.subscriptions = [subscription, ...store.subscriptions];
  }

  commit();
  return agency;
}

// ---- Plans ----------------------------------------------------------------

export function getPlans(): Plan[] {
  return ready().plans;
}

export function setPlans(list: Plan[]) {
  ready().plans = list;
  commit();
}

export function createPlan(input: Omit<Plan, 'id'>): Plan {
  const store = ready();
  const name = input.name.trim();
  if (store.plans.some((plan) => plan.name.trim().toLowerCase() === name.toLowerCase())) {
    throw new ApiError(400, 'plan_name_taken');
  }

  const plan: Plan = {
    ...input,
    id: nextId('p'),
    name,
    currency: input.currency ?? 'DZD',
    active: input.active ?? true,
    duration_months: input.duration_months ?? 1,
    features: input.features ?? [],
  };
  store.plans = [...store.plans, plan];
  commit();
  return plan;
}

// ---- Agency subscriptions (super admin) -----------------------------------

function withExpiredStatus(list: AgencySubscription[]): AgencySubscription[] {
  return list.map((subscription) => subscription);
}

export function getAgencySubscriptions(): AgencySubscription[] {
  return withExpiredStatus([...ready().subscriptions]);
}

export function getSubscriptionSummary(): SubscriptionSummary {
  const list = ready().subscriptions;
  return {
    total: list.length,
    active: list.filter((s) => s.status === 'active').length,
    pending: list.filter((s) => s.status === 'pending').length,
    expired: list.filter((s) => s.status === 'expired').length,
    suspended: list.filter((s) => s.status === 'suspended').length,
    monthlyRevenue: list.filter((s) => s.status === 'active' && s.payment_status === 'paid').reduce((sum, s) => sum + s.price, 0),
  };
}

export function renewAgencySubscription(id: string): AgencySubscription {
  const store = ready();
  const existing = store.subscriptions.find((s) => s.id === id);
  if (!existing) throw new ApiError(404, 'not_found');

  const plan = store.plans.find((p) => p.id === existing.plan_id);
  const today = new Date();
  const renewed: AgencySubscription = {
    ...existing,
    plan_name: plan?.name ?? existing.plan_name,
    price: plan?.price ?? existing.price,
    started_at: isoDate(),
    expires_at: addMonths(today, plan?.duration_months ?? 1),
    payment_status: 'paid',
    status: 'active',
  };
  store.subscriptions = store.subscriptions.map((s) => (s.id === id ? renewed : s));
  store.agencies = store.agencies.map((a) => (a.id === existing.agency_id ? { ...a, status: 'active' } : a));
  commit();
  return renewed;
}

export function cancelAgencySubscription(id: string): AgencySubscription {
  const store = ready();
  const existing = store.subscriptions.find((s) => s.id === id);
  if (!existing) throw new ApiError(404, 'not_found');

  const cancelled: AgencySubscription = { ...existing, status: 'suspended' };
  store.subscriptions = store.subscriptions.map((s) => (s.id === id ? cancelled : s));
  store.agencies = store.agencies.map((a) => (a.id === existing.agency_id ? { ...a, status: 'suspended' } : a));
  commit();
  return cancelled;
}

export function updateAgencySubscription(
  id: string,
  patch: Pick<AgencySubscription, 'plan_id' | 'plan_name' | 'price' | 'status'>,
): AgencySubscription {
  const store = ready();
  const existing = store.subscriptions.find((s) => s.id === id);
  if (!existing) throw new ApiError(404, 'not_found');

  const updated: AgencySubscription = { ...existing, ...patch };
  store.subscriptions = store.subscriptions.map((s) => (s.id === id ? updated : s));
  store.agencies = store.agencies.map((a) =>
    a.id === existing.agency_id
      ? {
          ...a,
          plan: updated.plan_name,
          status: updated.status === 'suspended' ? 'suspended' : updated.status === 'pending' ? 'pending' : 'active',
        }
      : a,
  );
  commit();
  return updated;
}

// ---- Analytics ------------------------------------------------------------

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

export function getAdminAnalytics(): AdminAnalytics {
  const store = ready();
  const months = lastMonths(8);
  const growth = months.map((key) => ({
    key,
    value: store.agencies.filter((agency) => monthKey(agency.created_at) === key).length,
  }));
  const revenue = months.map((key) => ({
    key,
    value: store.subscriptions
      .filter((subscription) => monthKey(subscription.started_at) === key && subscription.payment_status === 'paid')
      .reduce((sum, subscription) => sum + subscription.price, 0),
  }));

  const plans = store.plans
    .filter((plan) => plan.active !== false)
    .map((plan) => ({
      key: plan.id,
      label: plan.name,
      value: store.agencies.filter((agency) => agency.plan === plan.name).length,
    }));

  return {
    totals: {
      agencies: store.agencies.length,
      activeSubscriptions: store.subscriptions.filter((subscription) => subscription.status === 'active').length,
      revenue: revenue.reduce((sum, point) => sum + point.value, 0),
      pending: store.agencies.filter((agency) => agency.status === 'pending').length,
    },
    growth,
    revenue,
    plans,
    subscriptionStatus: [
      { key: 'active', value: store.subscriptions.filter((s) => s.status === 'active').length },
      { key: 'pending', value: store.subscriptions.filter((s) => s.status === 'pending').length },
      { key: 'expired', value: store.subscriptions.filter((s) => s.status === 'expired').length },
      { key: 'suspended', value: store.subscriptions.filter((s) => s.status === 'suspended').length },
    ],
    subscriptionsAvailable: true,
    revenueAvailable: true,
  };
}
