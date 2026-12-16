"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";

import {
  AlertCircle,
  Building2,
  CalendarDays,
  CheckCircle2,
  Crown,
  Eye,
  Loader2,
  Mail,
  MapPin,
  Phone,
  RefreshCw,
  Search,
  ShieldCheck,
  Users,
  X,
} from "lucide-react";

import { apiErrorMessage } from "@/lib/api/bff-client";
import {
  AGENCY_STATUS_LABELS,
  AGENCY_STATUS_OPTIONS,
  AGENCY_STATUS_STYLES,
  type Agency,
  type AgencyActionOption,
  type AgencyStatus,
  type AgencySubscription,
  agencyActionFor,
  applyAgencyAction,
  countAgenciesByStatus,
  fetchAgencySubscription,
  filterAgencies,
  filterAgenciesByStatus,
  getAgencies,
} from "@/lib/api/platform-agencies";
import { formatPrice } from "@/lib/api/subscription";

function formatDate(value: string | null): string {
  if (!value) return "—";

  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return "—";

  return parsed.toLocaleDateString("fr-FR", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function statusBadge(status: AgencyStatus) {
  return (
    <span
      className={`inline-flex rounded-full border px-3 py-1 text-xs font-semibold ${AGENCY_STATUS_STYLES[status]}`}
    >
      {AGENCY_STATUS_LABELS[status]}
    </span>
  );
}

export default function SuperAdminAgenciesPage() {
  const [agencies, setAgencies] = useState<Agency[]>([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<AgencyStatus | "all">(
    "all",
  );

  const [selected, setSelected] = useState<Agency | null>(null);
  const [confirming, setConfirming] = useState<{
    agency: Agency;
    option: AgencyActionOption;
  } | null>(null);
  const [processingId, setProcessingId] = useState<string | null>(null);

  const [subscription, setSubscription] = useState<AgencySubscription | null>(
    null,
  );
  const [subscriptionLoading, setSubscriptionLoading] = useState(false);
  const [subscriptionError, setSubscriptionError] = useState("");

  useEffect(() => {
    if (!selected) {
      setSubscription(null);
      setSubscriptionError("");
      setSubscriptionLoading(false);
      return;
    }

    let cancelled = false;
    setSubscription(null);
    setSubscriptionError("");
    setSubscriptionLoading(true);

    fetchAgencySubscription(selected.id)
      .then((data) => {
        if (!cancelled) setSubscription(data);
      })
      .catch((cause: unknown) => {
        if (!cancelled) {
          setSubscriptionError(
            apiErrorMessage(
              cause,
              "L'abonnement de cette agence est indisponible.",
            ),
          );
        }
      })
      .finally(() => {
        if (!cancelled) setSubscriptionLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [selected]);

  const load = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const rows = await getAgencies();
      setAgencies(rows);
    } catch (loadError) {
      setError(
        apiErrorMessage(
          loadError,
          "Impossible de charger les agences de la plateforme.",
        ),
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!notice) return;

    const timer = setTimeout(() => setNotice(""), 4000);
    return () => clearTimeout(timer);
  }, [notice]);

  const counts = useMemo(() => countAgenciesByStatus(agencies), [agencies]);

  const visibleAgencies = useMemo(
    () =>
      filterAgencies(
        filterAgenciesByStatus(agencies, statusFilter),
        query,
      ),
    [agencies, statusFilter, query],
  );

  async function runAction() {
    if (!confirming) return;

    const { agency, option } = confirming;

    try {
      setProcessingId(agency.id);
      setError("");

      const updated = await applyAgencyAction(agency.id, option.action);

      setAgencies((current) =>
        current.map((row) => (row.id === updated.id ? updated : row)),
      );
      setSelected((current) =>
        current && current.id === updated.id ? updated : current,
      );
      setConfirming(null);

      if (option.action === "suspend") {
        setNotice(`L'agence « ${agency.name} » a été suspendue.`);
      } else if (agency.status === "suspended") {
        setNotice(`L'agence « ${agency.name} » a été réactivée.`);
      } else {
        setNotice(`L'agence « ${agency.name} » a été approuvée.`);
      }
    } catch (actionError) {
      setConfirming(null);
      setError(
        apiErrorMessage(
          actionError,
          "Impossible de mettre à jour le statut de l'agence.",
        ),
      );
    } finally {
      setProcessingId(null);
    }
  }

  return (
    <div className="space-y-8">
      {/* Heading */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-sm text-gray-500">
            Plateforme / Administration
          </p>

          <h1 className="mt-2 text-2xl font-bold text-[#142D56] md:text-3xl">
            Agences
          </h1>

          <p className="mt-2 text-sm text-gray-500">
            Annuaire et cycle de vie des agences inscrites sur la
            plateforme.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void load()}
          disabled={loading}
          className="flex items-center gap-2 rounded-xl border border-[#B58A3D] bg-white px-4 py-2.5 text-sm font-semibold text-[#142D56] hover:bg-[#F7F2E8] disabled:opacity-50"
        >
          <RefreshCw size={16} className={loading ? "animate-spin" : ""} />
          Actualiser
        </button>
      </div>

      {notice && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-700"
        >
          <CheckCircle2 size={17} />
          {notice}
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          <span className="flex items-center gap-2">
            <AlertCircle size={17} />
            {error}
          </span>

          <button
            type="button"
            onClick={() => void load()}
            className="rounded-lg border border-red-300 px-3 py-1.5 text-xs font-semibold hover:bg-red-100"
          >
            Réessayer
          </button>
        </div>
      )}

      {/* Statistics */}
      <section className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <StatCard
          label="Agences"
          value={agencies.length}
          icon={<Building2 size={19} />}
          tone="navy"
        />
        <StatCard
          label="En attente"
          value={counts.pending}
          icon={<CalendarDays size={19} />}
          tone="gold"
        />
        <StatCard
          label="Actives"
          value={counts.active}
          icon={<ShieldCheck size={19} />}
          tone="green"
        />
        <StatCard
          label="Suspendues"
          value={counts.suspended}
          icon={<AlertCircle size={19} />}
          tone="red"
        />
      </section>

      {/* Filters */}
      <section className="rounded-xl border border-gray-100 bg-white p-4 shadow-sm">
        <div className="flex flex-col gap-3 md:flex-row md:items-center">
          <div className="flex flex-1 items-center gap-2 rounded-lg border border-gray-200 px-3 py-2.5">
            <Search size={17} className="text-gray-400" />

            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Rechercher par nom, e-mail, téléphone ou adresse..."
              aria-label="Rechercher une agence"
              className="w-full bg-transparent text-sm text-[#142D56] outline-none placeholder:text-gray-400"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(event) =>
              setStatusFilter(
                event.target.value as AgencyStatus | "all",
              )
            }
            aria-label="Filtrer par statut"
            className="rounded-lg border border-gray-200 px-3 py-2.5 text-sm text-[#142D56] outline-none focus:border-[#B58A3D]"
          >
            {AGENCY_STATUS_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>

        <p className="mt-3 text-xs text-gray-500">
          {visibleAgencies.length} agence(s) affichée(s) sur{" "}
          {agencies.length}.
        </p>
      </section>

      {/* Table */}
      <section className="overflow-hidden rounded-xl border border-gray-100 bg-white shadow-sm">
        {loading && agencies.length === 0 ? (
          <div className="flex items-center justify-center gap-2 px-6 py-16 text-sm text-gray-500">
            <Loader2 size={18} className="animate-spin" />
            Chargement des agences...
          </div>
        ) : visibleAgencies.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <Building2
              size={34}
              className="mx-auto text-gray-300"
            />
            <p className="mt-3 text-sm font-semibold text-[#142D56]">
              Aucune agence à afficher
            </p>
            <p className="mt-1 text-sm text-gray-500">
              {agencies.length === 0
                ? "Aucune agence n'est encore inscrite sur la plateforme."
                : "Aucune agence ne correspond à votre recherche ou à ce filtre."}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead className="bg-[#FAFAF8] text-xs uppercase text-gray-500">
                <tr>
                  <th className="px-6 py-4 font-semibold">Agence</th>
                  <th className="px-6 py-4 font-semibold">Contact</th>
                  <th className="px-6 py-4 font-semibold">Inscription</th>
                  <th className="px-6 py-4 font-semibold">Statut</th>
                  <th className="px-6 py-4 font-semibold">Actions</th>
                </tr>
              </thead>

              <tbody>
                {visibleAgencies.map((agency) => {
                  const option = agencyActionFor(agency.status);

                  return (
                    <tr
                      key={agency.id}
                      className="border-t border-gray-100"
                    >
                      <td className="px-6 py-4">
                        <p className="font-semibold text-[#142D56]">
                          {agency.name}
                        </p>
                        {agency.address && (
                          <p className="mt-1 text-xs text-gray-500">
                            {agency.address}
                          </p>
                        )}
                      </td>

                      <td className="px-6 py-4 text-gray-600">
                        <p>{agency.email || "—"}</p>
                        <p className="mt-1 text-xs text-gray-500">
                          {agency.phone || "—"}
                        </p>
                      </td>

                      <td className="px-6 py-4 text-gray-600">
                        {formatDate(agency.createdAt)}
                      </td>

                      <td className="px-6 py-4">
                        {statusBadge(agency.status)}
                      </td>

                      <td className="px-6 py-4">
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setSelected(agency)}
                            className="flex items-center gap-1.5 rounded-lg border border-gray-200 px-3 py-2 text-xs font-semibold text-[#142D56] hover:bg-[#F1F2F5]"
                          >
                            <Eye size={14} />
                            Détails
                          </button>

                          {option && (
                            <button
                              type="button"
                              onClick={() =>
                                setConfirming({ agency, option })
                              }
                              disabled={processingId === agency.id}
                              className={
                                option.variant === "danger"
                                  ? "rounded-lg border border-red-200 px-3 py-2 text-xs font-semibold text-red-600 hover:bg-red-50 disabled:opacity-50"
                                  : "rounded-lg bg-[#142D56] px-3 py-2 text-xs font-semibold text-white hover:bg-[#1d3c70] disabled:opacity-50"
                              }
                            >
                              {processingId === agency.id
                                ? "Traitement..."
                                : option.label}
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Details modal */}
      {selected && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-[#142D56]/50 p-4 backdrop-blur-sm">
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`Détails de l'agence ${selected.name}`}
            className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl md:p-8"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-gray-400">
                  Fiche agence
                </p>
                <h2 className="mt-1 text-2xl font-bold text-[#142D56]">
                  {selected.name}
                </h2>
              </div>

              <button
                type="button"
                onClick={() => setSelected(null)}
                aria-label="Fermer"
                className="rounded-lg p-2 text-gray-500 hover:bg-gray-100"
              >
                <X size={22} />
              </button>
            </div>

            <div className="mt-4">{statusBadge(selected.status)}</div>

            <dl className="mt-6 space-y-4 text-sm">
              <DetailRow
                icon={<Mail size={16} />}
                label="E-mail"
                value={selected.email || "—"}
              />
              <DetailRow
                icon={<Phone size={16} />}
                label="Téléphone"
                value={selected.phone || "—"}
              />
              <DetailRow
                icon={<MapPin size={16} />}
                label="Adresse"
                value={selected.address || "—"}
              />
              <DetailRow
                icon={<CalendarDays size={16} />}
                label="Date d'inscription"
                value={formatDate(selected.createdAt)}
              />
              <DetailRow
                icon={<ShieldCheck size={16} />}
                label="Identifiant"
                value={selected.id}
              />
            </dl>

            <div className="mt-6 rounded-xl border border-gray-200 p-4">
              <div className="flex items-center justify-between gap-3">
                <p className="flex items-center gap-2 text-sm font-semibold text-[#142D56]">
                  <Crown size={16} className="text-[#B58A3D]" />
                  Abonnement
                </p>

                {subscription && (
                  <span
                    className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                      subscription.subscribed
                        ? "bg-green-50 text-green-700"
                        : "bg-amber-50 text-amber-700"
                    }`}
                  >
                    {subscription.subscribed
                      ? "Actif"
                      : "Aucun abonnement actif"}
                  </span>
                )}
              </div>

              {subscriptionLoading && (
                <p className="mt-3 flex items-center gap-2 text-xs text-gray-500">
                  <Loader2 size={14} className="animate-spin" />
                  Chargement de l&apos;abonnement...
                </p>
              )}

              {subscriptionError && (
                <p className="mt-3 text-xs text-red-600">{subscriptionError}</p>
              )}

              {!subscriptionLoading && !subscriptionError && subscription && (
                subscription.plan ? (
                  <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-2">
                    <div>
                      <dt className="text-[11px] uppercase tracking-wide text-gray-400">
                        Forfait
                      </dt>
                      <dd className="font-medium text-[#142D56]">
                        {subscription.plan.name}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[11px] uppercase tracking-wide text-gray-400">
                        Prix mensuel
                      </dt>
                      <dd className="font-medium text-[#142D56]">
                        {formatPrice(subscription.plan.price)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[11px] uppercase tracking-wide text-gray-400">
                        Début
                      </dt>
                      <dd className="font-medium text-[#142D56]">
                        {formatDate(subscription.startedAt)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[11px] uppercase tracking-wide text-gray-400">
                        Expiration
                      </dt>
                      <dd className="font-medium text-[#142D56]">
                        {formatDate(subscription.endsAt)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[11px] uppercase tracking-wide text-gray-400">
                        Comptes actifs
                      </dt>
                      <dd className="flex items-center gap-1.5 font-medium text-[#142D56]">
                        <Users size={14} className="text-[#B58A3D]" />
                        {subscription.activeAgents} /{" "}
                        {subscription.plan.maxAgents}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[11px] uppercase tracking-wide text-gray-400">
                        Limite de biens
                      </dt>
                      <dd className="font-medium text-[#142D56]">
                        {subscription.plan.maxProperties.toLocaleString(
                          "fr-FR",
                        )}
                      </dd>
                    </div>
                  </dl>
                ) : (
                  <p className="mt-3 text-xs text-gray-500">
                    Aucun abonnement actif enregistré pour cette agence.
                  </p>
                )
              )}
            </div>

            <div className="mt-7 flex flex-wrap justify-end gap-3 border-t border-gray-100 pt-5">
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="rounded-xl border border-gray-200 px-5 py-2.5 text-sm font-semibold text-gray-600 hover:bg-gray-50"
              >
                Fermer
              </button>

              {agencyActionFor(selected.status) && (
                <button
                  type="button"
                  onClick={() => {
                    const option = agencyActionFor(selected.status);
                    if (option) {
                      setConfirming({ agency: selected, option });
                    }
                  }}
                  className="rounded-xl bg-[#142D56] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#1d3c70]"
                >
                  {agencyActionFor(selected.status)?.label}
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Confirmation modal */}
      {confirming && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center bg-[#142D56]/60 p-4 backdrop-blur-sm">
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Confirmer l'action"
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl md:p-8"
          >
            <h2 className="text-xl font-bold text-[#142D56]">
              {confirming.option.label} « {confirming.agency.name} » ?
            </h2>

            <p className="mt-3 text-sm text-gray-600">
              {confirming.option.description}
            </p>

            <div className="mt-7 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setConfirming(null)}
                disabled={processingId !== null}
                className="rounded-xl border border-gray-200 px-5 py-2.5 text-sm font-semibold text-gray-600 hover:bg-gray-50 disabled:opacity-50"
              >
                Annuler
              </button>

              <button
                type="button"
                onClick={() => void runAction()}
                disabled={processingId !== null}
                className={
                  confirming.option.variant === "danger"
                    ? "rounded-xl bg-red-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-60"
                    : "rounded-xl bg-[#142D56] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#1d3c70] disabled:opacity-60"
                }
              >
                {processingId ? "Traitement..." : "Confirmer"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function StatCard({
  label,
  value,
  icon,
  tone,
}: {
  label: string;
  value: number;
  icon: ReactNode;
  tone: "navy" | "gold" | "green" | "red";
}) {
  const tones = {
    navy: "bg-[#142D56]/10 text-[#142D56]",
    gold: "bg-[#F7F2E8] text-[#B58A3D]",
    green: "bg-green-50 text-green-600",
    red: "bg-red-50 text-red-600",
  } as const;

  return (
    <div className="rounded-xl border border-gray-100 bg-white p-5 shadow-sm">
      <div
        className={`flex h-10 w-10 items-center justify-center rounded-lg ${tones[tone]}`}
      >
        {icon}
      </div>

      <p className="mt-4 text-sm text-gray-500">{label}</p>
      <p className="mt-1 text-3xl font-bold text-[#142D56]">{value}</p>
    </div>
  );
}

function DetailRow({
  icon,
  label,
  value,
}: {
  icon: ReactNode;
  label: string;
  value: string;
}) {
  return (
    <div className="flex items-start gap-3">
      <span className="mt-0.5 text-[#B58A3D]">{icon}</span>

      <div className="min-w-0">
        <dt className="text-xs uppercase tracking-wide text-gray-400">
          {label}
        </dt>
        <dd className="mt-0.5 break-words font-medium text-[#142D56]">
          {value}
        </dd>
      </div>
    </div>
  );
}
