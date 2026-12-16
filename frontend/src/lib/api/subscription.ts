import { bffRequest } from "./bff-client";

export interface SubscriptionPlan {
  id: string;
  code: string;
  name: string;
  price: number;
  maxAgents: number;
  maxProperties: number;
}

export type PaymentStatus = "pending" | "paid" | "failed";

export interface SubscriptionPayment {
  id: string;
  planCode: string;
  planName: string;
  amount: number;
  status: string;
  provider: string;
  invoiceNumber: string;
  createdAt: string | null;
  paidAt: string | null;
}

export interface SubscriptionOverview {
  subscribed: boolean;
  plan: SubscriptionPlan | null;
  startedAt: string | null;
  endsAt: string | null;
  activeAgents: number;
  plans: SubscriptionPlan[];
  payments: SubscriptionPayment[];
}

export type PaymentOutcome = "success" | "failure";

export const PAYMENT_STATUS_LABELS: Record<string, string> = {
  pending: "En attente",
  paid: "Payé",
  failed: "Échoué",
};

const DZD = new Intl.NumberFormat("fr-DZ", {
  style: "currency",
  currency: "DZD",
  maximumFractionDigits: 0,
});

const DATE = new Intl.DateTimeFormat("fr-DZ", {
  day: "2-digit",
  month: "long",
  year: "numeric",
});

export function formatPrice(amount: number): string {
  return DZD.format(Number.isFinite(amount) ? amount : 0);
}

export function formatDate(value: string | null): string {
  if (!value) return "-";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "-" : DATE.format(date);
}

/** Pourcentage d'agents actifs par rapport à la limite du forfait. */
export function agentUsagePercent(
  activeAgents: number,
  maxAgents: number,
): number {
  if (maxAgents <= 0) return 0;
  return Math.min(100, Math.round((activeAgents / maxAgents) * 100));
}

export async function getSubscriptionOverview(): Promise<SubscriptionOverview> {
  return bffRequest<SubscriptionOverview>("/api/subscription");
}

/** Ouvre une tentative de paiement (aucun montant n'est envoyé). */
export async function requestPlan(
  planCode: string,
): Promise<SubscriptionPayment> {
  return bffRequest<SubscriptionPayment>("/api/subscription", {
    method: "POST",
    body: JSON.stringify({ plan: planCode }),
  });
}

/**
 * Finalise la tentative avec le fournisseur simulé d'Identity. L'activation
 * réelle est décidée par Identity, jamais par l'interface.
 */
export async function simulatePlanPayment(
  paymentId: string,
  outcome: PaymentOutcome,
): Promise<SubscriptionPayment> {
  return bffRequest<SubscriptionPayment>(
    `/api/subscription/payments/${paymentId}/simulate`,
    {
      method: "POST",
      body: JSON.stringify({ result: outcome }),
    },
  );
}
