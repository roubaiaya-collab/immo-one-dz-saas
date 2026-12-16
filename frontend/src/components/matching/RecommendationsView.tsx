"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  Building2,
  Check,
  History,
  Loader2,
  MapPin,
  RefreshCw,
  Sparkles,
  User,
  X,
} from "lucide-react";

import type { Client } from "@/app/manager/clients/types";
import type { Property } from "@/app/manager/properties/types";
import { apiErrorMessage } from "@/lib/api/bff-client";
import { getClients } from "@/lib/api/clients";
import {
  activeExclusionId,
  cancelMatchingExclusion,
  convertMatchingRecommendation,
  getMatchingRecommendation,
  getMatchingRecommendations,
  getMatchingRejectionReasons,
  rejectMatchingRecommendation,
  updateMatchingCommercialStatus,
  type CommercialStatus,
  type MatchingHistoryEntry,
  type MatchingReason,
  type MatchingRecommendation,
  type MatchingRecommendationDetail,
} from "@/lib/api/matching";
import { getPropertiesData } from "@/lib/api/properties";
import {
  getDirection,
  type Language,
} from "@/lib/i18n/language";
import {
  getMatchingMessages,
  type MatchingMessages,
} from "@/lib/i18n/matching";

export type RecommendationScope = "agent" | "manager";

const COMMERCIAL_STATUSES: CommercialStatus[] = [
  "new",
  "contacted",
  "interested",
  "visit_scheduled",
  "negotiation",
];

const STATUS_STYLES: Record<string, string> = {
  new: "bg-blue-50 text-blue-700 border-blue-200",
  contacted: "bg-amber-50 text-amber-700 border-amber-200",
  interested: "bg-emerald-50 text-emerald-700 border-emerald-200",
  visit_scheduled: "bg-purple-50 text-purple-700 border-purple-200",
  negotiation: "bg-indigo-50 text-indigo-700 border-indigo-200",
};

function formatDate(
  value: string | null,
  language: Language,
): string {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "-";
  return date.toLocaleDateString(language === "ar" ? "ar-DZ" : "fr-DZ", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function formatPrice(value: number, language: Language): string {
  return new Intl.NumberFormat(language === "ar" ? "ar-DZ" : "fr-DZ", {
    style: "currency",
    currency: "DZD",
    maximumFractionDigits: 0,
  }).format(Number.isFinite(value) ? value : 0);
}

function statusLabel(t: MatchingMessages, value: string): string {
  return t.statuses[value] ?? value;
}

function reasonLabel(t: MatchingMessages, value: string | null): string {
  if (!value) return "";
  return t.inactiveReasons[value] ?? value;
}

function eventLabel(t: MatchingMessages, value: string): string {
  return t.events[value] ?? value;
}

function scoreBadge(score: number | null, t: MatchingMessages) {
  const available = score !== null;
  return (
    <span
      className={`shrink-0 rounded-full border px-3 py-1 text-xs font-bold ${
        available
          ? "border-[#E9DFC9] bg-[#F5EEDC] text-[#8A6420]"
          : "border-gray-200 bg-gray-50 text-gray-500"
      }`}
    >
      {available ? `${Math.round(score)}%` : t.scoreUnavailable}
    </span>
  );
}

export function RecommendationsView({
  scope,
  language,
}: {
  scope: RecommendationScope;
  language: Language;
}) {
  const t = useMemo(() => getMatchingMessages(language), [language]);
  const direction = getDirection(language);
  // Les notes secondaires suivent l'échelle nommée côté Manager ; le rendu Agent reste inchangé.
  const noteTextClass = scope === "manager" ? "text-xs" : "text-[11px]";

  const [items, setItems] = useState<MatchingRecommendation[]>([]);
  const [count, setCount] = useState(0);
  const [reasons, setReasons] = useState<MatchingReason[]>([]);
  const [properties, setProperties] = useState<Map<string, Property>>(
    new Map(),
  );
  const [clients, setClients] = useState<Map<string, Client>>(new Map());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);

  const [detail, setDetail] = useState<MatchingRecommendationDetail | null>(
    null,
  );
  const [detailLoading, setDetailLoading] = useState(false);

  const [rejecting, setRejecting] = useState<MatchingRecommendation | null>(
    null,
  );
  const [rejectReason, setRejectReason] = useState("");
  const [rejectComment, setRejectComment] = useState("");

  const [converting, setConverting] = useState<MatchingRecommendation | null>(
    null,
  );

  const load = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const [page, extras] = await Promise.all([
        getMatchingRecommendations({ page_size: 100 }),
        Promise.allSettled([
          getMatchingRejectionReasons(),
          getPropertiesData(),
          getClients(),
        ]),
      ]);

      setItems(page.results);
      setCount(page.count);

      const [reasonsResult, propertiesResult, clientsResult] = extras;

      setReasons(
        reasonsResult.status === "fulfilled" ? reasonsResult.value : [],
      );
      setProperties(
        propertiesResult.status === "fulfilled"
          ? new Map(
              propertiesResult.value.properties.map((item) => [
                item.id,
                item,
              ]),
            )
          : new Map(),
      );
      setClients(
        clientsResult.status === "fulfilled"
          ? new Map(clientsResult.value.map((item) => [item.id, item]))
          : new Map(),
      );
    } catch (cause) {
      setError(apiErrorMessage(cause, t.errorFallback));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    void load();
  }, [load]);

  function replaceItem(updated: MatchingRecommendation) {
    setItems((current) =>
      current.map((item) => (item.id === updated.id ? updated : item)),
    );
    setDetail((current) =>
      current && current.recommendation.id === updated.id
        ? { ...current, recommendation: updated }
        : current,
    );
  }

  async function changeStatus(
    item: MatchingRecommendation,
    status: CommercialStatus,
  ) {
    if (status === item.commercialStatus) return;

    setBusyId(item.id);
    setError("");
    setNotice("");

    try {
      replaceItem(await updateMatchingCommercialStatus(item.id, status));
      setNotice(t.successStatus);
    } catch (cause) {
      setError(apiErrorMessage(cause, t.errorFallback));
    } finally {
      setBusyId(null);
    }
  }

  async function openDetails(item: MatchingRecommendation) {
    setDetailLoading(true);
    setError("");
    setNotice("");

    try {
      setDetail(await getMatchingRecommendation(item.id));
    } catch (cause) {
      setError(apiErrorMessage(cause, t.errorFallback));
    } finally {
      setDetailLoading(false);
    }
  }

  async function submitReject() {
    if (!rejecting || !rejectReason) return;

    setBusyId(rejecting.id);
    setError("");
    setNotice("");

    try {
      const result = await rejectMatchingRecommendation(
        rejecting.id,
        rejectReason,
        rejectComment,
      );
      const target = result.recommendation;
      setRejecting(null);
      setRejectReason("");
      setRejectComment("");
      setNotice(t.successReject);
      await load();
      await openDetails(target);
    } catch (cause) {
      setError(apiErrorMessage(cause, t.errorFallback));
    } finally {
      setBusyId(null);
    }
  }

  async function confirmConvert() {
    if (!converting) return;

    setBusyId(converting.id);
    setError("");
    setNotice("");

    try {
      replaceItem(await convertMatchingRecommendation(converting.id));
      setConverting(null);
      setNotice(t.successConvert);
    } catch (cause) {
      setError(apiErrorMessage(cause, t.errorFallback));
    } finally {
      setBusyId(null);
    }
  }

  async function cancelExclusion(exclusionId: string, itemId: string) {
    setBusyId(itemId);
    setError("");
    setNotice("");

    try {
      await cancelMatchingExclusion(exclusionId);
      setNotice(t.successCancel);
      await load();
      const refreshed = await getMatchingRecommendation(itemId);
      setDetail(refreshed);
    } catch (cause) {
      setError(apiErrorMessage(cause, t.errorFallback));
    } finally {
      setBusyId(null);
    }
  }

  const activeExclusion = detail
    ? activeExclusionId(detail.history)
    : null;

  return (
    <div dir={direction} className="min-h-screen bg-[#F7F7ED]">
      <div className="bg-[#142D56] px-6 py-7 md:px-8">
        <h1 className="text-2xl font-bold text-white">{t.pageTitle}</h1>
        <p className="mt-2 text-sm text-white/80">
          {scope === "manager" ? t.managerSubtitle : t.agentSubtitle}
        </p>
      </div>

      <div className="px-5 py-6 md:px-8">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Sparkles size={21} className="text-[#B58A3D]" />
            <h2 className="text-xl font-bold text-[#142D56]">
              {t.pageTitle}
            </h2>
            <span className="rounded-full bg-[#D9F7CC] px-3 py-1 text-xs font-semibold text-green-700">
              {count} {t.recommendationsFound}
            </span>
          </div>

          <button
            type="button"
            onClick={() => void load()}
            disabled={loading}
            className="flex items-center gap-2 rounded-xl border border-[#E3DCC8] bg-white px-4 py-2 text-xs font-semibold text-[#142D56] transition hover:bg-[#F5F1E4] disabled:opacity-60"
          >
            <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
            {t.refresh}
          </button>
        </div>

        <p className="mb-4 text-xs text-gray-500">{t.scopeNote}</p>

        {notice && (
          <p className="mb-4 rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-700">
            {notice}
          </p>
        )}

        {error && (
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            <span className="flex items-center gap-2">
              <AlertCircle size={16} />
              {error}
            </span>
            <button
              type="button"
              onClick={() => void load()}
              className="rounded-lg border border-red-200 px-3 py-1.5 text-xs font-semibold hover:bg-red-100"
            >
              {t.retry}
            </button>
          </div>
        )}

        {loading ? (
          <div className="flex flex-col items-center justify-center rounded-2xl bg-white py-16">
            <RefreshCw size={30} className="animate-spin text-[#B58A3D]" />
            <p className="mt-3 text-sm text-gray-500">{t.loading}</p>
          </div>
        ) : items.length === 0 ? (
          <div className="rounded-2xl bg-white px-6 py-16 text-center shadow-sm">
            <Sparkles size={42} className="mx-auto text-[#CBA45C]" />
            <h3 className="mt-4 text-lg font-bold text-[#142D56]">
              {t.emptyTitle}
            </h3>
            <p className="mt-2 text-sm text-gray-500">{t.emptyText}</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
            {items.map((item) => {
              const property = properties.get(item.propertyId);
              const client = clients.get(item.clientId);
              const busy = busyId === item.id;
              const converted = item.isConverted;

              return (
                <article
                  key={item.id}
                  className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm transition hover:shadow-md"
                >
                  <div className="flex items-center justify-between gap-3 px-4 pb-3 pt-4">
                    <h3 className="flex min-w-0 items-center gap-2 truncate text-sm font-semibold text-[#142D56]">
                      <User size={15} className="shrink-0 text-[#B58A3D]" />
                      {client?.name ?? t.unknownClient}
                    </h3>
                    {scoreBadge(item.score, t)}
                  </div>

                  <div className="mx-4 rounded-xl border border-[#EFEAD9] bg-[#FCFBF5] p-4">
                    <p className="flex items-center gap-2 text-sm font-semibold text-[#142D56]">
                      <Building2 size={15} className="text-[#B58A3D]" />
                      {property
                        ? `${property.reference} · ${property.type}`
                        : t.unknownProperty}
                    </p>

                    {property && (
                      <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-gray-500">
                        <span className="flex items-center gap-1">
                          <MapPin size={13} />
                          {property.city}
                        </span>
                        <span>{formatPrice(property.price, language)}</span>
                        <span>{property.transaction}</span>
                      </div>
                    )}
                  </div>

                  <div className="p-4">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`rounded-full border px-3 py-1 text-xs font-semibold ${
                          STATUS_STYLES[item.commercialStatus] ??
                          "border-gray-200 bg-gray-50 text-gray-600"
                        }`}
                      >
                        {statusLabel(t, item.commercialStatus)}
                      </span>

                      <span
                        className={`rounded-full border px-3 py-1 text-xs font-semibold ${
                          item.compatibilityState === "active"
                            ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                            : "border-gray-200 bg-gray-50 text-gray-600"
                        }`}
                      >
                        {item.compatibilityState === "active"
                          ? t.compatible
                          : t.incompatible}
                      </span>

                      {converted && (
                        <span className="rounded-full border border-indigo-200 bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">
                          {t.converted}
                        </span>
                      )}
                    </div>

                    {item.inactiveReason && (
                      <p className="mt-3 text-xs text-gray-500">
                        {reasonLabel(t, item.inactiveReason)}
                      </p>
                    )}

                    <p className="mt-3 text-xs text-gray-400">
                      {t.lastCalculated}: {formatDate(item.lastCalculatedAt, language)}
                    </p>

                    {converted && (
                      <p className="mt-2 text-xs text-indigo-600">
                        {t.convertedNote}
                      </p>
                    )}

                    <p className={`mt-3 rounded-lg bg-[#F2F6EF] px-3 py-2 ${noteTextClass} leading-relaxed text-green-800`}>
                      {t.scoreHelp}
                    </p>

                    <div className="mt-4 flex flex-wrap items-center gap-2">
                      <select
                        aria-label={t.statusTitle}
                        value={item.commercialStatus}
                        disabled={busy || converted}
                        onChange={(event) =>
                          void changeStatus(
                            item,
                            event.target.value as CommercialStatus,
                          )
                        }
                        className="h-9 rounded-lg border border-gray-300 bg-white px-2 text-xs font-semibold text-[#142D56] outline-none focus:border-[#B58A3D] disabled:opacity-50"
                      >
                        {COMMERCIAL_STATUSES.map((status) => (
                          <option key={status} value={status}>
                            {statusLabel(t, status)}
                          </option>
                        ))}
                      </select>

                      <button
                        type="button"
                        onClick={() => void openDetails(item)}
                        disabled={busy || detailLoading}
                        className="flex h-9 items-center gap-1.5 rounded-lg border border-gray-200 px-3 text-xs font-semibold text-[#142D56] transition hover:bg-[#F7F5EF] disabled:opacity-50"
                      >
                        <History size={14} />
                        {t.details}
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setRejectReason("");
                          setRejectComment("");
                          setRejecting(item);
                        }}
                        disabled={busy || converted}
                        className="flex h-9 items-center gap-1.5 rounded-lg border border-gray-200 px-3 text-xs font-semibold text-[#142D56] transition hover:border-red-300 hover:bg-red-50 hover:text-red-600 disabled:opacity-40"
                      >
                        <X size={14} />
                        {t.reject}
                      </button>

                      {!converted && (
                        <button
                          type="button"
                          onClick={() => setConverting(item)}
                          disabled={busy}
                          className="flex h-9 items-center gap-1.5 rounded-lg bg-[#CBA45C] px-3 text-xs font-bold text-[#142D56] transition hover:bg-[#B58A3D] disabled:opacity-50"
                        >
                          <Check size={14} />
                          {t.convert}
                        </button>
                      )}

                      {busy && (
                        <Loader2
                          size={16}
                          className="animate-spin text-[#B58A3D]"
                        />
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>

      {detailLoading && !detail && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-[#142D56]/40">
          <Loader2 size={32} className="animate-spin text-white" />
        </div>
      )}

      {detail && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-[#142D56]/50 p-4 backdrop-blur-sm">
          <div
            role="dialog"
            aria-modal="true"
            aria-label={t.details}
            className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-[#142D56]">
                  {t.details}
                </h2>
                <p className="mt-1 text-xs text-gray-500">
                  {clients.get(detail.recommendation.clientId)?.name ??
                    t.unknownClient}{" "}
                  ·{" "}
                  {properties.get(detail.recommendation.propertyId)
                    ?.reference ?? t.unknownProperty}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDetail(null)}
                aria-label={t.close}
                className="rounded-lg p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-600"
              >
                <X size={18} />
              </button>
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-2">
              {scoreBadge(detail.recommendation.score, t)}
              <span className="rounded-full border border-gray-200 bg-gray-50 px-3 py-1 text-xs font-semibold text-gray-600">
                {statusLabel(t, detail.recommendation.commercialStatus)}
              </span>
              {detail.recommendation.inactiveReason && (
                <span className="rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-700">
                  {reasonLabel(t, detail.recommendation.inactiveReason)}
                </span>
              )}
            </div>

            {activeExclusion && (
              <div className="mt-5 rounded-xl border border-amber-200 bg-amber-50 p-4">
                <p className="text-xs leading-relaxed text-amber-800">
                  {t.exclusionHint}
                </p>
                <button
                  type="button"
                  disabled={busyId === detail.recommendation.id}
                  onClick={() =>
                    void cancelExclusion(
                      activeExclusion,
                      detail.recommendation.id,
                    )
                  }
                  className="mt-3 h-9 rounded-lg bg-[#142D56] px-3 text-xs font-semibold text-white hover:bg-[#0F2344] disabled:opacity-60"
                >
                  {t.cancelExclusion}
                </button>
              </div>
            )}

            <h3 className="mt-6 text-sm font-bold text-[#142D56]">
              {t.historyTitle}
            </h3>

            {detail.history.length === 0 ? (
              <p className="mt-2 text-xs text-gray-500">{t.historyEmpty}</p>
            ) : (
              <ol className="mt-3 space-y-3">
                {detail.history.map((entry: MatchingHistoryEntry) => (
                  <li
                    key={entry.id}
                    className="rounded-xl border border-gray-100 bg-[#FBFAF6] p-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-xs font-semibold text-[#142D56]">
                        {eventLabel(t, entry.eventType)}
                      </p>
                      <time className={`${noteTextClass} text-gray-400`}>
                        {formatDate(entry.createdAt, language)}
                      </time>
                    </div>

                    <p className={`mt-1 ${noteTextClass} text-gray-500`}>
                      {entry.previousCommercialStatus &&
                      entry.newCommercialStatus &&
                      entry.previousCommercialStatus !==
                        entry.newCommercialStatus
                        ? `${statusLabel(t, entry.previousCommercialStatus)} → ${statusLabel(t, entry.newCommercialStatus)}`
                        : ""}
                      {entry.scoreBefore !== null &&
                      entry.scoreAfter !== null
                        ? ` Score ${entry.scoreBefore} → ${entry.scoreAfter}`
                        : ""}
                    </p>

                    {entry.comment && (
                      <p className={`mt-1 ${noteTextClass} italic text-gray-500`}>
                        {entry.comment}
                      </p>
                    )}
                  </li>
                ))}
              </ol>
            )}

            <button
              type="button"
              onClick={() => setDetail(null)}
              className="mt-6 h-10 w-full rounded-xl border border-[#DDE2EA] text-sm font-semibold text-[#5F6D85] hover:bg-[#F7F7ED]"
            >
              {t.close}
            </button>
          </div>
        </div>
      )}

      {rejecting && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-[#142D56]/50 p-4 backdrop-blur-sm">
          <div
            role="dialog"
            aria-modal="true"
            aria-label={t.rejectionTitle}
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl"
          >
            <h2 className="text-lg font-bold text-[#142D56]">
              {t.rejectionTitle}
            </h2>

            <label className="mt-4 block text-xs font-semibold text-gray-600">
              {t.rejectionReason}
              <select
                value={rejectReason}
                onChange={(event) => setRejectReason(event.target.value)}
                className="mt-1 h-10 w-full rounded-lg border border-gray-300 bg-white px-2 text-sm text-[#142D56] outline-none focus:border-[#B58A3D]"
              >
                <option value="">-</option>
                {reasons.map((reason) => (
                  <option key={reason.id} value={reason.id}>
                    {reason.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="mt-3 block text-xs font-semibold text-gray-600">
              {t.rejectionComment}
              <textarea
                value={rejectComment}
                onChange={(event) => setRejectComment(event.target.value)}
                maxLength={2000}
                rows={3}
                className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none focus:border-[#B58A3D]"
              />
            </label>

            {reasons.length === 0 && (
              <p className="mt-2 text-xs text-amber-600">
                {t.errorFallback}
              </p>
            )}

            <div className="mt-5 flex flex-col gap-2">
              <button
                type="button"
                disabled={!rejectReason || busyId === rejecting.id}
                onClick={() => void submitReject()}
                className="h-10 rounded-xl bg-[#142D56] text-sm font-semibold text-white hover:bg-[#0F2344] disabled:opacity-50"
              >
                {busyId === rejecting.id ? t.processing : t.confirm}
              </button>
              <button
                type="button"
                onClick={() => setRejecting(null)}
                className="h-10 rounded-xl border border-[#DDE2EA] text-sm font-semibold text-[#5F6D85] hover:bg-[#F7F7ED]"
              >
                {t.cancel}
              </button>
            </div>
          </div>
        </div>
      )}

      {converting && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-[#142D56]/50 p-4 backdrop-blur-sm">
          <div
            role="dialog"
            aria-modal="true"
            aria-label={t.convert}
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl"
          >
            <h2 className="text-lg font-bold text-[#142D56]">{t.convert}</h2>
            <p className="mt-2 text-sm text-[#5F6D85]">{t.convertedNote}</p>

            <div className="mt-5 flex flex-col gap-2">
              <button
                type="button"
                disabled={busyId === converting.id}
                onClick={() => void confirmConvert()}
                className="h-10 rounded-xl bg-[#142D56] text-sm font-semibold text-white hover:bg-[#0F2344] disabled:opacity-50"
              >
                {busyId === converting.id ? t.processing : t.confirm}
              </button>
              <button
                type="button"
                onClick={() => setConverting(null)}
                className="h-10 rounded-xl border border-[#DDE2EA] text-sm font-semibold text-[#5F6D85] hover:bg-[#F7F7ED]"
              >
                {t.cancel}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
