"use client";

import { useEffect, useState } from "react";
import {
  Check,
  Crown,
  Users,
  Building2,
  CreditCard,
  Sparkles,
  ArrowUpRight,
} from "lucide-react";

import type {
  Plan,
  SubscriptionData,
} from "./types";

import {
  getSubscription,
  requestPlan,
} from "@/lib/api/subscription";

function ProgressBar({ percent }: { percent: number }) {
  const safePercent = Math.min(100, Math.max(0, percent));

  return (
    <div className="h-2 w-full overflow-hidden rounded-full bg-[#EAE7DD]">
      <div
        className="h-full rounded-full bg-[#CBA45C] transition-all duration-500"
        style={{ width: `${safePercent}%` }}
      />
    </div>
  );
}

export default function SubscriptionPage() {
  const [subscription, setSubscription] =
    useState<SubscriptionData | null>(null);

  const [loading, setLoading] = useState(true);
  const [requestingPlan, setRequestingPlan] = useState<string | null>(null);
  const [requestedPlan, setRequestedPlan] = useState<string | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    async function loadSubscription() {
      try {
        setLoading(true);
        const data = await getSubscription();
        setSubscription(data);
      } catch {
        setError("Impossible de charger les informations d'abonnement.");
      } finally {
        setLoading(false);
      }
    }

    loadSubscription();
  }, []);

  async function handleRequestPlan(plan: Plan) {
    try {
      setRequestingPlan(plan.id);
      setRequestedPlan(null);
      setError("");

      await requestPlan(plan.id);

      setRequestedPlan(plan.name);

      setTimeout(() => {
        setRequestedPlan(null);
      }, 3000);
    } catch {
      setError("Impossible d'envoyer votre demande. Veuillez réessayer.");
    } finally {
      setRequestingPlan(null);
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F7F7ED] p-6">
        <div className="mx-auto max-w-7xl">
          <div className="mb-6 h-8 w-64 animate-pulse rounded-lg bg-gray-200" />
          <div className="mb-6 h-36 animate-pulse rounded-2xl bg-white" />
          <div className="grid gap-5 md:grid-cols-3">
            {[1, 2, 3].map((item) => (
              <div
                key={item}
                className="h-64 animate-pulse rounded-2xl bg-white"
              />
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (!subscription) {
    return (
      <div className="min-h-screen bg-[#F7F7ED] p-6">
        <div className="mx-auto max-w-7xl rounded-2xl border border-red-100 bg-white p-6">
          <h1 className="text-xl font-bold text-[#142D56]">
            Abonnement et facturation
          </h1>
          <p className="mt-3 text-sm text-red-600">
            {error || "Impossible de charger les données."}
          </p>
        </div>
      </div>
    );
  }

  const { plans, currentPlanId, usage, invoices } = subscription;

  return (
    <div className="min-h-screen bg-[#F7F7ED] px-4 py-7 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl">

        {/* Page heading */}

        <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <div className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#B58A3D]">
              <CreditCard size={15} />
              Gestion du compte
            </div>

            <h1 className="text-2xl font-bold text-[#142D56] sm:text-3xl">
              Abonnement et facturation
            </h1>

            <p className="mt-2 text-sm text-[#687995]">
              Gérez votre forfait, suivez votre utilisation et consultez vos paiements.
            </p>
          </div>

          <div className="flex w-fit items-center gap-2 rounded-xl border border-[#E9DFC9] bg-white px-4 py-3 shadow-sm">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#F5EEDC] text-[#B58A3D]">
              <Crown size={19} />
            </div>
            <div>
              <p className="text-[11px] text-[#687995]">Votre forfait</p>
              <p className="text-sm font-bold text-[#142D56]">
                {plans.find((p) => p.id === currentPlanId)?.name || "Starter"}
              </p>
            </div>
          </div>
        </div>

        {/* Usage section */}

        <section className="mb-8 overflow-hidden rounded-2xl border border-[#EAE5D9] bg-white shadow-sm">
          <div className="flex flex-col justify-between gap-2 border-b border-[#F0EEE8] px-6 py-5 sm:flex-row sm:items-center">
            <div>
              <h2 className="text-lg font-bold text-[#142D56]">
                Utilisation du forfait
              </h2>
              <p className="mt-1 text-xs text-[#687995]">
                Consultez votre consommation actuelle.
              </p>
            </div>

            <span className="w-fit rounded-full bg-[#F5EEDC] px-3 py-1.5 text-xs font-semibold text-[#9A7535]">
              Forfait actuel
            </span>
          </div>

          <div className="grid gap-6 p-6 md:grid-cols-2">

            {/* Agents */}

            <div className="rounded-xl border border-[#EEECE5] bg-[#FCFCF8] p-5">
              <div className="mb-5 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#EAF0F8] text-[#142D56]">
                    <Users size={21} />
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold text-[#142D56]">
                      Agents
                    </h3>
                    <p className="text-xs text-[#687995]">
                      Nombre d'agents utilisés
                    </p>
                  </div>
                </div>

                <span className="text-lg font-bold text-[#142D56]">
                  {usage.agents.used}
                  <span className="text-sm font-medium text-[#687995]">
                    {" "}/ {usage.agents.max}
                  </span>
                </span>
              </div>

              <ProgressBar percent={usage.agents.percent} />

              <p className="mt-3 text-xs text-[#687995]">
                {Math.max(0, usage.agents.max - usage.agents.used)} places restantes
              </p>
            </div>

            {/* Properties */}

            <div className="rounded-xl border border-[#EEECE5] bg-[#FCFCF8] p-5">
              <div className="mb-5 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#F5EEDC] text-[#B58A3D]">
                    <Building2 size={21} />
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold text-[#142D56]">
                      Biens immobiliers
                    </h3>
                    <p className="text-xs text-[#687995]">
                      Nombre de biens enregistrés
                    </p>
                  </div>
                </div>

                <span className="text-lg font-bold text-[#142D56]">
                  {usage.biens.used}
                  <span className="text-sm font-medium text-[#687995]">
                    {" "}/ {usage.biens.max}
                  </span>
                </span>
              </div>

              <ProgressBar percent={usage.biens.percent} />

              <p className="mt-3 text-xs text-[#687995]">
                {Math.max(0, usage.biens.max - usage.biens.used)} biens restants
              </p>
            </div>
          </div>
        </section>

        {/* Plans section */}

        <section className="mb-8">
          <div className="mb-5">
            <div className="mb-1 flex items-center gap-2">
              <Sparkles size={18} className="text-[#B58A3D]" />
              <h2 className="text-lg font-bold text-[#142D56]">
                Nos forfaits
              </h2>
            </div>

            <p className="text-sm text-[#687995]">
              Choisissez le forfait qui correspond aux besoins de votre agence.
            </p>
          </div>

          <div className="grid items-stretch gap-5 md:grid-cols-3">
            {plans.map((plan) => {
              const isCurrent = plan.id === currentPlanId;
              const isPro = plan.id === "pro";

              return (
                <article
                  key={plan.id}
                  className={`relative flex flex-col overflow-hidden rounded-2xl border bg-white shadow-sm transition duration-300 hover:-translate-y-1 hover:shadow-lg ${
                    isCurrent
                      ? "border-2 border-[#B58A3D]"
                      : "border-[#EAE5D9]"
                  }`}
                >
                  {isCurrent && (
                    <div className="absolute right-0 top-0 rounded-bl-xl bg-[#B58A3D] px-4 py-2 text-[10px] font-bold text-white">
                      FORFAIT ACTUEL
                    </div>
                  )}

                  {isPro && !isCurrent && (
                    <div className="absolute right-0 top-0 rounded-bl-xl bg-[#142D56] px-4 py-2 text-[10px] font-bold text-white">
                      POPULAIRE
                    </div>
                  )}

                  <div className="border-b border-[#F0EEE8] p-6">
                    <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-[#F5EEDC] text-[#B58A3D]">
                      {plan.id === "starter" ? (
                        <Building2 size={21} />
                      ) : plan.id === "pro" ? (
                        <Sparkles size={21} />
                      ) : (
                        <Crown size={21} />
                      )}
                    </div>

                    <h3 className="text-xl font-bold text-[#142D56]">
                      {plan.name}
                    </h3>

                    <p className="mt-1 text-xs text-[#687995]">
                      {plan.id === "starter"
                        ? "Pour les agences en démarrage"
                        : plan.id === "pro"
                        ? "Pour les agences en croissance"
                        : "Pour les grandes agences"}
                    </p>
                  </div>

                  <div className="flex flex-1 flex-col p-6">
                    <p className="mb-4 text-xs font-bold uppercase tracking-wider text-[#687995]">
                      Fonctionnalités incluses
                    </p>

                    <ul className="mb-7 flex flex-col gap-4">
                      {plan.features.map((feature) => (
                        <li
                          key={feature}
                          className="flex items-start gap-3 text-sm text-[#34445F]"
                        >
                          <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#F5EEDC] text-[#A47B35]">
                            <Check size={12} strokeWidth={3} />
                          </span>
                          {feature}
                        </li>
                      ))}
                    </ul>

                    {isCurrent ? (
                      <div className="mt-auto flex items-center justify-center gap-2 rounded-xl bg-[#F5EEDC] py-3 text-sm font-bold text-[#9A7535]">
                        <Check size={17} />
                        Votre forfait actuel
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleRequestPlan(plan)}
                        disabled={requestingPlan !== null}
                        className="mt-auto flex items-center justify-center gap-2 rounded-xl bg-[#142D56] px-4 py-3 text-sm font-semibold text-white transition hover:bg-[#203D6B] disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        {requestingPlan === plan.id ? (
                          "Envoi en cours..."
                        ) : (
                          <>
                            Demander ce forfait
                            <ArrowUpRight size={16} />
                          </>
                        )}
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        {/* Success and error messages */}

        {requestedPlan && (
          <div className="mb-6 flex items-center gap-3 rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-700">
            <Check size={19} />
            Votre demande pour le forfait {requestedPlan} a été envoyée.
          </div>
        )}

        {error && (
          <div className="mb-6 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-600">
            {error}
          </div>
        )}

        {/* Billing section */}

        <section className="overflow-hidden rounded-2xl border border-[#EAE5D9] bg-white shadow-sm">
          <div className="flex flex-col justify-between gap-3 border-b border-[#F0EEE8] px-6 py-5 sm:flex-row sm:items-center">
            <div>
              <div className="mb-1 flex items-center gap-2">
                <CreditCard size={18} className="text-[#B58A3D]" />
                <h2 className="text-lg font-bold text-[#142D56]">
                  Informations de facturation
                </h2>
              </div>

              <p className="text-xs text-[#687995]">
                Consultez l'historique de vos paiements et factures.
              </p>
            </div>

            <span className="w-fit rounded-lg bg-[#F5EEDC] px-3 py-2 text-xs font-medium text-[#9A7535]">
              {invoices.length} facture(s)
            </span>
          </div>

          <div className="overflow-x-auto p-6">
            <table className="w-full min-w-[600px] border-collapse text-left">
              <thead>
                <tr className="bg-[#142D56] text-xs text-white">
                  <th className="rounded-l-lg px-5 py-4 font-semibold">
                    Date
                  </th>
                  <th className="px-5 py-4 font-semibold">
                    Description
                  </th>
                  <th className="px-5 py-4 font-semibold">
                    Montant
                  </th>
                  <th className="rounded-r-lg px-5 py-4 font-semibold">
                    Statut
                  </th>
                </tr>
              </thead>

              <tbody>
                {invoices.length === 0 ? (
                  <tr>
                    <td
                      colSpan={4}
                      className="py-10 text-center text-sm text-[#687995]"
                    >
                      Aucune facture disponible.
                    </td>
                  </tr>
                ) : (
                  invoices.map((invoice) => (
                    <tr
                      key={invoice.id}
                      className="border-b border-[#EEECE5] transition hover:bg-[#FCFCF8]"
                    >
                      <td className="px-5 py-5 text-sm text-[#34445F]">
                        {invoice.date}
                      </td>

                      <td className="px-5 py-5 text-sm font-medium text-[#142D56]">
                        {invoice.description}
                      </td>

                      <td className="px-5 py-5 text-sm font-semibold text-[#142D56]">
                        {invoice.amount}
                      </td>

                      <td className="px-5 py-5">
                        <span className="inline-flex rounded-full bg-green-50 px-3 py-1.5 text-xs font-semibold text-green-700">
                          {invoice.status}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>

            <div className="mt-5 flex items-center gap-2 text-xs text-[#687995]">
              <CreditCard size={15} />
              Paiement sécurisé par CIB / Edahabia
            </div>
          </div>
        </section>

      </div>
    </div>
  );
}