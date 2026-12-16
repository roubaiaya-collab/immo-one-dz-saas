"use client";

import { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  Building2,
  Check,
  CreditCard,
  Crown,
  Receipt,
  Users,
} from "lucide-react";

import { apiErrorMessage } from "@/lib/api/bff-client";
import {
  agentUsagePercent,
  formatDate,
  formatPrice,
  getSubscriptionOverview,
  PAYMENT_STATUS_LABELS,
  requestPlan,
  simulatePlanPayment,
  type PaymentOutcome,
  type SubscriptionOverview,
  type SubscriptionPayment,
  type SubscriptionPlan,
} from "@/lib/api/subscription";

function ProgressBar({ percent }: { percent: number }) {
  return (
    <div className="h-2 w-full overflow-hidden rounded-full bg-[#EAE7DD]">
      <div
        className="h-full rounded-full bg-[#CBA45C] transition-all duration-500"
        style={{ width: `${Math.min(100, Math.max(0, percent))}%` }}
      />
    </div>
  );
}

export default function SubscriptionPage() {
  const [overview, setOverview] = useState<SubscriptionOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedPlan, setSelectedPlan] = useState<SubscriptionPlan | null>(
    null,
  );
  const [payment, setPayment] = useState<SubscriptionPayment | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      setOverview(await getSubscriptionOverview());
    } catch (cause) {
      setError(
        apiErrorMessage(
          cause,
          "Impossible de charger les informations d'abonnement.",
        ),
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  function closeModal() {
    if (busy) return;
    setSelectedPlan(null);
    setPayment(null);
  }

  async function startPayment(plan: SubscriptionPlan) {
    setBusy(true);
    setNotice("");

    try {
      setPayment(await requestPlan(plan.code));
    } catch (cause) {
      setSelectedPlan(null);
      setError(
        apiErrorMessage(cause, "La demande de forfait n'a pas pu être créée."),
      );
    } finally {
      setBusy(false);
    }
  }

  async function settle(outcome: PaymentOutcome) {
    if (!payment) return;

    setBusy(true);
    setNotice("");

    try {
      const settled = await simulatePlanPayment(payment.id, outcome);
      // L'historique est relu dans les deux cas : Identity enregistre aussi
      // les tentatives échouées.
      const refreshed = await getSubscriptionOverview();
      setOverview(refreshed);

      if (settled.status === "paid") {
        setNotice(
          `Abonnement ${settled.planName} activé jusqu'au ${formatDate(
            refreshed.endsAt,
          )} (paiement simulé).`,
        );
      } else {
        setNotice(
          "Paiement simulé en échec : le forfait de l'agence n'a pas changé.",
        );
      }

      setSelectedPlan(null);
      setPayment(null);
    } catch (cause) {
      setError(
        apiErrorMessage(cause, "Le paiement n'a pas pu être finalisé."),
      );
      setSelectedPlan(null);
      setPayment(null);
    } finally {
      setBusy(false);
    }
  }

  if (loading && !overview) {
    return (
      <div className="space-y-6">
        <div className="h-8 w-64 animate-pulse rounded-lg bg-gray-200" />
        <div className="h-40 animate-pulse rounded-2xl bg-white" />
        <div className="grid gap-5 md:grid-cols-3">
          {[1, 2, 3].map((item) => (
            <div
              key={item}
              className="h-64 animate-pulse rounded-2xl bg-white"
            />
          ))}
        </div>
      </div>
    );
  }

  if (!overview) {
    return (
      <div className="rounded-2xl border border-red-100 bg-white p-6">
        <h1 className="text-xl font-bold text-[#142D56]">
          Abonnement et facturation
        </h1>
        <p className="mt-3 flex items-center gap-2 text-sm text-red-600">
          <AlertCircle size={16} />
          {error || "Impossible de charger les données d'abonnement."}
        </p>
        <button
          type="button"
          onClick={() => void load()}
          className="mt-4 rounded-xl bg-[#142D56] px-4 py-2 text-sm font-semibold text-white hover:bg-[#0F2344]"
        >
          Réessayer
        </button>
      </div>
    );
  }

  const plan = overview.plan;
  const currentCode = plan?.code ?? null;
  const active = overview.subscribed && plan !== null;

  return (
    <div className="space-y-7">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <div className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#B58A3D]">
            <CreditCard size={15} />
            Gestion du compte
          </div>
          <h1 className="text-2xl font-bold text-[#142D56] sm:text-3xl">
            Abonnement et facturation
          </h1>
          <p className="mt-2 text-sm text-[#687995]">
            Forfait réel de l&apos;agence, limites et paiements enregistrés par
            Identity.
          </p>
        </div>

        <div className="flex w-fit items-center gap-2 rounded-xl border border-[#E9DFC9] bg-white px-4 py-3 shadow-sm">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#F5EEDC] text-[#B58A3D]">
            <Crown size={19} />
          </div>
          <div>
            <p className="text-[11px] text-[#687995]">
              {active ? "Forfait actuel" : "Forfait par défaut"}
            </p>
            <p className="text-sm font-bold text-[#142D56]">
              {plan?.name ?? "Aucun"}
            </p>
          </div>
        </div>
      </div>

      {notice && (
        <p className="rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-700">
          {notice}
        </p>
      )}

      {error && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          <span className="flex items-center gap-2">
            <AlertCircle size={16} />
            {error}
          </span>
          <button
            type="button"
            onClick={() => void load()}
            className="rounded-lg border border-red-200 px-3 py-1.5 text-xs font-semibold hover:bg-red-100"
          >
            Réessayer
          </button>
        </div>
      )}

      <section className="overflow-hidden rounded-2xl border border-[#EAE5D9] bg-white shadow-sm">
        <div className="flex flex-col justify-between gap-2 border-b border-[#F0EEE8] px-6 py-5 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-lg font-bold text-[#142D56]">
              État de l&apos;abonnement
            </h2>
            <p className="mt-1 text-xs text-[#687995]">
              Données enregistrées par le service Identity.
            </p>
          </div>
          <span
            className={`w-fit rounded-full px-3 py-1.5 text-xs font-semibold ${
              active
                ? "bg-green-50 text-green-700"
                : "bg-amber-50 text-amber-700"
            }`}
          >
            {active ? "Abonnement actif" : "Aucun abonnement actif"}
          </span>
        </div>

        <div className="grid gap-6 p-6 md:grid-cols-2">
          <div className="rounded-xl border border-[#EEECE5] bg-[#FCFCF8] p-5">
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#EAF0F8] text-[#142D56]">
                  <Users size={21} />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-[#142D56]">
                    Comptes actifs
                  </h3>
                  <p className="text-xs text-[#687995]">
                    Comptes actifs / limite du forfait
                  </p>
                </div>
              </div>
              <span className="text-lg font-bold text-[#142D56]">
                {overview.activeAgents}
                <span className="text-sm font-medium text-[#687995]">
                  {" "}
                  / {plan?.maxAgents ?? "-"}
                </span>
              </span>
            </div>
            <ProgressBar
              percent={
                plan ? agentUsagePercent(overview.activeAgents, plan.maxAgents) : 0
              }
            />
            <p className="mt-3 text-xs text-[#687995]">
              Identity compte tous les comptes actifs de l&apos;agence
              (administrateur et managers inclus) et applique cette limite à la
              création d&apos;employés.
            </p>
          </div>

          <div className="rounded-xl border border-[#EEECE5] bg-[#FCFCF8] p-5">
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#F5EEDC] text-[#B58A3D]">
                  <Building2 size={21} />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-[#142D56]">
                    Biens immobiliers
                  </h3>
                  <p className="text-xs text-[#687995]">
                    Limite prévue par le forfait
                  </p>
                </div>
              </div>
              <span className="text-lg font-bold text-[#142D56]">
                {plan?.maxProperties.toLocaleString("fr-DZ") ?? "-"}
              </span>
            </div>
            <p className="text-xs text-[#687995]">
              Le décompte des biens appartient au service Propriétés : il
              n&apos;est pas exposé par Identity et n&apos;est donc pas affiché
              ici.
            </p>
          </div>
        </div>

        <dl className="grid gap-4 border-t border-[#F0EEE8] px-6 py-5 text-sm sm:grid-cols-3">
          <div>
            <dt className="text-xs uppercase tracking-wide text-[#8A94A6]">
              Début
            </dt>
            <dd className="mt-1 font-semibold text-[#142D56]">
              {formatDate(overview.startedAt)}
            </dd>
          </div>
          <div>
            <dt className="text-xs uppercase tracking-wide text-[#8A94A6]">
              Expiration
            </dt>
            <dd className="mt-1 font-semibold text-[#142D56]">
              {formatDate(overview.endsAt)}
            </dd>
          </div>
          <div>
            <dt className="text-xs uppercase tracking-wide text-[#8A94A6]">
              Prix mensuel
            </dt>
            <dd className="mt-1 font-semibold text-[#142D56]">
              {plan ? formatPrice(plan.price) : "-"}
            </dd>
          </div>
        </dl>
      </section>

      <section>
        <div className="mb-5">
          <h2 className="text-lg font-bold text-[#142D56]">Nos forfaits</h2>
          <p className="text-sm text-[#687995]">
            Les limites et les tarifs proviennent directement d&apos;Identity.
          </p>
        </div>

        <div className="grid items-stretch gap-5 md:grid-cols-3">
          {overview.plans.map((item) => {
            const isCurrent = item.code === currentCode;

            return (
              <article
                key={item.id}
                className={`relative flex flex-col overflow-hidden rounded-2xl border bg-white p-6 shadow-sm ${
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

                <h3 className="text-lg font-bold text-[#142D56]">
                  {item.name}
                </h3>
                <p className="mt-1 text-2xl font-black text-[#142D56]">
                  {formatPrice(item.price)}
                  <span className="text-sm font-medium text-[#687995]">
                    {" "}
                    / mois
                  </span>
                </p>

                <ul className="mt-5 space-y-2 text-sm text-[#5F6D85]">
                  <li className="flex items-center gap-2">
                    <Check size={15} className="text-[#B58A3D]" />
                    {item.maxAgents} comptes maximum
                  </li>
                  <li className="flex items-center gap-2">
                    <Check size={15} className="text-[#B58A3D]" />
                    {item.maxProperties.toLocaleString("fr-DZ")} biens maximum
                  </li>
                </ul>

                <button
                  type="button"
                  disabled={isCurrent}
                  onClick={() => {
                    setNotice("");
                    setPayment(null);
                    setSelectedPlan(item);
                  }}
                  className={`mt-6 h-10 w-full rounded-xl text-sm font-semibold transition ${
                    isCurrent
                      ? "cursor-not-allowed border border-[#EAE5D9] text-[#9AA3B2]"
                      : "bg-[#142D56] text-white hover:bg-[#0F2344]"
                  }`}
                >
                  {isCurrent ? "Forfait actuel" : "Choisir ce forfait"}
                </button>
              </article>
            );
          })}
        </div>
      </section>

      <section className="overflow-hidden rounded-2xl border border-[#EAE5D9] bg-white shadow-sm">
        <div className="flex items-center gap-2 border-b border-[#F0EEE8] px-6 py-5">
          <Receipt size={18} className="text-[#B58A3D]" />
          <div>
            <h2 className="text-lg font-bold text-[#142D56]">
              Paiements enregistrés
            </h2>
            <p className="text-xs text-[#687995]">
              Le prestataire actuel est simulé : aucun débit réel n&apos;a lieu.
            </p>
          </div>
        </div>

        {overview.payments.length === 0 ? (
          <p className="px-6 py-8 text-sm text-[#687995]">
            Aucun paiement enregistré pour cette agence.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead className="bg-[#FBFBF6] text-xs uppercase tracking-wide text-[#8A94A6]">
                <tr>
                  <th className="px-6 py-3">Facture</th>
                  <th className="px-6 py-3">Forfait</th>
                  <th className="px-6 py-3">Montant</th>
                  <th className="px-6 py-3">Statut</th>
                  <th className="px-6 py-3">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0EEE8]">
                {overview.payments.map((item) => (
                  <tr key={item.id}>
                    <td className="px-6 py-3 font-medium text-[#142D56]">
                      {item.invoiceNumber || "En attente"}
                    </td>
                    <td className="px-6 py-3 text-[#5F6D85]">
                      {item.planName || item.planCode}
                    </td>
                    <td className="px-6 py-3 text-[#5F6D85]">
                      {formatPrice(item.amount)}
                    </td>
                    <td className="px-6 py-3">
                      <span
                        className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                          item.status === "paid"
                            ? "bg-green-50 text-green-700"
                            : item.status === "failed"
                              ? "bg-red-50 text-red-600"
                              : "bg-amber-50 text-amber-700"
                        }`}
                      >
                        {PAYMENT_STATUS_LABELS[item.status] ?? item.status}
                      </span>
                    </td>
                    <td className="px-6 py-3 text-[#5F6D85]">
                      {formatDate(item.paidAt ?? item.createdAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {selectedPlan && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-[#142D56]/50 p-4 backdrop-blur-sm">
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`Changer de forfait ${selectedPlan.name}`}
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl"
          >
            <h2 className="text-lg font-bold text-[#142D56]">
              {payment ? "Résultat du paiement simulé" : "Changer de forfait"}
            </h2>

            {payment ? (
              <p className="mt-3 text-sm leading-relaxed text-[#5F6D85]">
                La tentative pour <strong>{payment.planName}</strong> a été
                enregistrée dans Identity. Choisissez le résultat simulé du
                prestataire : un succès active le forfait pour 30 jours, un
                échec ne change rien.
              </p>
            ) : (
              <p className="mt-3 text-sm leading-relaxed text-[#5F6D85]">
                Le forfait <strong>{selectedPlan.name}</strong> sera facturé{" "}
                <strong>{formatPrice(selectedPlan.price)}</strong> / mois. Le
                paiement est simulé : aucun débit réel n&apos;aura lieu.
              </p>
            )}

            <div className="mt-6 flex flex-col gap-2">
              {payment ? (
                <>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void settle("success")}
                    className="h-10 rounded-xl bg-[#142D56] text-sm font-semibold text-white hover:bg-[#0F2344] disabled:opacity-60"
                  >
                    {busy ? "Traitement..." : "Simuler un paiement réussi"}
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void settle("failure")}
                    className="h-10 rounded-xl border border-red-200 text-sm font-semibold text-red-600 hover:bg-red-50 disabled:opacity-60"
                  >
                    Simuler un paiement échoué
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void startPayment(selectedPlan)}
                  className="h-10 rounded-xl bg-[#142D56] text-sm font-semibold text-white hover:bg-[#0F2344] disabled:opacity-60"
                >
                  {busy ? "Création..." : "Continuer"}
                </button>
              )}

              <button
                type="button"
                disabled={busy}
                onClick={closeModal}
                className="h-10 rounded-xl border border-[#DDE2EA] text-sm font-semibold text-[#5F6D85] hover:bg-[#F7F7ED] disabled:opacity-60"
              >
                Annuler
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
