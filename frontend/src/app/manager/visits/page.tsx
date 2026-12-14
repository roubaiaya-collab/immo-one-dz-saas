"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";

import {
  ChevronLeft,
  ChevronRight,
  Clock,
  MapPin,
  Pencil,
  Plus,
  Trash2,
  User,
  X,
} from "lucide-react";

import {
  apiErrorMessage,
  apiFieldErrors,
} from "@/lib/api/bff-client";
import {
  VISIT_STATUS_OPTIONS,
  VISIT_TYPE_OPTIONS,
} from "@/lib/api/manager-adapters";
import {
  createVisit,
  deleteVisit,
  getVisitOptions,
  getVisits,
  updateVisit,
} from "@/lib/api/visits";

import type {
  Visit,
  VisitForm,
  VisitOptions,
  VisitStatus,
  VisitType,
} from "./types";

const HOURS = [9, 10, 11, 12, 13, 14, 15, 16, 17];
const HOUR_HEIGHT = 50;

const fieldClass =
  "mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm outline-none focus:border-[#B58A3D]";

function pad(value: number): string {
  return String(value).padStart(2, "0");
}

function dateKey(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(
    date.getDate(),
  )}`;
}

function parseDateKey(value: string): Date {
  return new Date(`${value}T00:00:00`);
}

function todayKey(): string {
  return dateKey(new Date());
}

function startOfWeek(date: Date): Date {
  const result = new Date(date);
  const offset = (result.getDay() + 6) % 7;
  result.setDate(result.getDate() - offset);
  result.setHours(0, 0, 0, 0);
  return result;
}

function addDays(date: Date, days: number): Date {
  const result = new Date(date);
  result.setDate(result.getDate() + days);
  return result;
}

function formatDateLabel(value: string): string {
  return parseDateKey(value).toLocaleDateString("fr-FR", {
    weekday: "short",
    day: "numeric",
    month: "short",
  });
}

function formatWeekLabel(start: Date): string {
  const end = addDays(start, 4);
  const sameMonth = start.getMonth() === end.getMonth();

  const startLabel = start.toLocaleDateString("fr-FR", {
    day: "numeric",
    month: sameMonth ? undefined : "short",
  });
  const endLabel = end.toLocaleDateString("fr-FR", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

  return `${startLabel} – ${endLabel}`;
}

function visitColor(type: VisitType): string {
  switch (type) {
    case "Visite":
      return "bg-[#142D56] text-white";

    case "RDV":
      return "bg-[#CBA557] text-white";

    case "Relance":
      return "bg-[#2EC653] text-white";

    case "Réunion":
      return "bg-[#7C6A9E] text-white";
  }
}

function dotColor(type: VisitType): string {
  switch (type) {
    case "Visite":
      return "bg-[#142D56]";

    case "RDV":
      return "bg-[#CBA557]";

    case "Relance":
      return "bg-[#2EC653]";

    case "Réunion":
      return "bg-[#7C6A9E]";
  }
}

function statusClass(status: VisitStatus): string {
  switch (status) {
    case "À confirmer":
      return "bg-[#FDE3B0] text-[#D9901A]";

    case "Confirmée":
      return "bg-[#CDEFD0] text-[#2E8B3E]";

    case "Terminée":
      return "bg-[#DCE6F5] text-[#3B5B8C]";

    case "Annulée":
      return "bg-[#F8D7DA] text-[#B02A37]";
  }
}

function fieldError(
  errors: Record<string, string[]>,
  field: string,
): string | undefined {
  return errors[field]?.[0];
}

const EMPTY_VISIT: VisitForm = {
  clientId: "",
  propertyId: "",
  scheduledDate: todayKey(),
  scheduledTime: "09:00",
  durationMinutes: "60",
  visitType: "Visite",
  status: "À confirmer",
  notes: "",
};

export default function VisitsPage() {
  const [visits, setVisits] = useState<Visit[]>([]);
  const [options, setOptions] = useState<VisitOptions>({
    clients: [],
    properties: [],
  });

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [weekStart, setWeekStart] = useState<Date>(() =>
    startOfWeek(new Date()),
  );

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Visit | null>(null);
  const [form, setForm] = useState<VisitForm>(EMPTY_VISIT);
  const [formErrors, setFormErrors] = useState<
    Record<string, string[]>
  >({});
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  /* ---------- Load ---------- */

  const loadData = useCallback(async (showLoading = true) => {
    if (showLoading) setLoading(true);

    try {
      const [visitRows, visitOptions] = await Promise.all([
        getVisits(),
        getVisitOptions(),
      ]);

      setVisits(visitRows);
      setOptions(visitOptions);
      setError("");
    } catch (loadError) {
      setError(
        apiErrorMessage(
          loadError,
          "Impossible de charger le calendrier des visites.",
        ),
      );
    } finally {
      if (showLoading) setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(""), 3500);
    return () => clearTimeout(timer);
  }, [notice]);

  /* ---------- Derived data ---------- */

  const weekDays = useMemo(
    () =>
      Array.from({ length: 5 }, (_, index) =>
        addDays(weekStart, index),
      ),
    [weekStart],
  );

  const sortedVisits = useMemo(
    () =>
      [...visits].sort((first, second) =>
        `${first.scheduledDate}T${first.scheduledTime}`.localeCompare(
          `${second.scheduledDate}T${second.scheduledTime}`,
        ),
      ),
    [visits],
  );

  const nextVisits = useMemo(() => {
    const today = todayKey();
    return sortedVisits
      .filter((visit) => visit.scheduledDate >= today)
      .slice(0, 6);
  }, [sortedVisits]);

  /* ---------- Modal ---------- */

  function openCreate() {
    setEditing(null);
    setForm({
      ...EMPTY_VISIT,
      clientId: options.clients[0]?.id ?? "",
    });
    setFormErrors({});
    setError("");
    setModalOpen(true);
  }

  function openEdit(visit: Visit) {
    setEditing(visit);
    setForm({
      clientId: visit.clientId,
      propertyId: visit.propertyId ?? "",
      scheduledDate: visit.scheduledDate,
      scheduledTime: visit.scheduledTime,
      durationMinutes: String(visit.durationMinutes),
      visitType: visit.visitType,
      status: visit.status,
      notes: visit.notes,
    });
    setFormErrors({});
    setError("");
    setModalOpen(true);
  }

  async function saveVisit(
    event: React.FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault();
    setError("");
    setFormErrors({});

    const duration = Number(form.durationMinutes);

    if (!form.clientId) {
      setFormErrors({ client: ["Le client est obligatoire."] });
      return;
    }
    if (!form.scheduledDate) {
      setFormErrors({
        scheduled_date: ["La date est obligatoire."],
      });
      return;
    }
    if (!form.scheduledTime) {
      setFormErrors({
        scheduled_time: ["L'heure est obligatoire."],
      });
      return;
    }
    if (!Number.isFinite(duration) || duration < 1) {
      setFormErrors({
        duration_minutes: [
          "La durée doit être supérieure ou égale à 1 minute.",
        ],
      });
      return;
    }

    const isEdit = editing !== null;

    try {
      setSaving(true);

      if (editing) {
        await updateVisit(editing.id, form);
      } else {
        await createVisit(form);
      }

      setModalOpen(false);
      setEditing(null);
      setWeekStart(startOfWeek(parseDateKey(form.scheduledDate)));
      setNotice(
        isEdit
          ? "La visite a été modifiée avec succès."
          : "La visite a été ajoutée avec succès.",
      );
      await loadData(false);
    } catch (saveError) {
      setError(
        apiErrorMessage(
          saveError,
          "Impossible d'enregistrer la visite.",
        ),
      );
      setFormErrors(apiFieldErrors(saveError));
    } finally {
      setSaving(false);
    }
  }

  async function removeVisit(visit: Visit) {
    const confirmed = window.confirm(
      `Supprimer la visite de ${visit.clientName} du ${formatDateLabel(
        visit.scheduledDate,
      )} à ${visit.scheduledTime} ?`,
    );

    if (!confirmed) return;

    try {
      setDeletingId(visit.id);
      setError("");
      await deleteVisit(visit.id);
      setNotice("La visite a été supprimée avec succès.");
      await loadData(false);
    } catch (deleteError) {
      setError(
        apiErrorMessage(
          deleteError,
          "Impossible de supprimer la visite.",
        ),
      );
    } finally {
      setDeletingId(null);
    }
  }

  /* ---------- Loading ---------- */

  if (loading) {
    return (
      <div className="flex min-h-[400px] items-center justify-center">
        <p className="text-sm text-[#687995]">
          Chargement du calendrier...
        </p>
      </div>
    );
  }

  /* ---------- Render ---------- */

  return (
    <div className="min-h-screen bg-[#FFFBE8] px-4 py-5 md:px-6">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-black">
            Visites et calendrier
          </h1>

          <p className="text-[10px] text-[#687995]">
            Calendrier partagé : visites, rendez-vous et relances ·{" "}
            {formatWeekLabel(weekStart)}.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={openCreate}
            disabled={options.clients.length === 0}
            className="flex items-center gap-1 rounded-full bg-[#142D56] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#203D6B] disabled:cursor-not-allowed disabled:opacity-50"
            title={
              options.clients.length === 0
                ? "Créez un client avant d'ajouter une visite."
                : "Ajouter une visite"
            }
          >
            <Plus size={14} />
            Nouvelle visite
          </button>

          <span className="rounded-full bg-[#142D56] px-5 py-1 text-xs text-white">
            Manager
          </span>
        </div>
      </div>

      {notice && (
        <div className="mb-4 rounded-lg border border-green-200 bg-green-50 px-4 py-2 text-sm text-green-700">
          {notice}
        </div>
      )}

      {error && (
        <div className="mb-4 flex items-center justify-between rounded-lg border border-red-200 bg-red-50 px-4 py-2 text-sm text-red-700">
          <span>{error}</span>

          <button
            type="button"
            onClick={() => setError("")}
            aria-label="Fermer le message"
          >
            <X size={16} />
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 gap-3 xl:grid-cols-[1fr_190px]">
        {/* Calendar */}

        <div className="overflow-hidden rounded-md border border-[#E9E5D6] bg-[#F7F7ED] shadow-sm">
          <div className="flex items-center justify-between border-b border-[#E8E8DE] px-3 py-2">
            <button
              type="button"
              onClick={() =>
                setWeekStart((current) => addDays(current, -7))
              }
              className="rounded-full p-1 text-[#142D56] hover:bg-[#E8E4D4]"
              aria-label="Semaine précédente"
            >
              <ChevronLeft size={16} />
            </button>

            <span className="text-[10px] font-semibold text-[#142D56]">
              {formatWeekLabel(weekStart)}
            </span>

            <button
              type="button"
              onClick={() =>
                setWeekStart((current) => addDays(current, 7))
              }
              className="rounded-full p-1 text-[#142D56] hover:bg-[#E8E4D4]"
              aria-label="Semaine suivante"
            >
              <ChevronRight size={16} />
            </button>
          </div>

          <div className="grid grid-cols-[35px_repeat(5,minmax(95px,1fr))] border-b border-[#E8E8DE]">
            <div />

            {weekDays.map((day) => (
              <div
                key={dateKey(day)}
                className="py-3 text-center text-[9px] font-semibold text-[#142D56]"
              >
                {day.toLocaleDateString("fr-FR", {
                  weekday: "short",
                })}{" "}
                {day.getDate()}
              </div>
            ))}
          </div>

          <div className="overflow-x-auto">
            <div className="min-w-[530px]">
              <div className="relative grid grid-cols-[35px_repeat(5,minmax(95px,1fr))]">
                <div>
                  {HOURS.map((hour) => (
                    <div
                      key={hour}
                      className="flex items-start justify-center border-b border-[#E8E8DE] pt-1 text-[8px] text-[#687995]"
                      style={{ height: HOUR_HEIGHT }}
                    >
                      {`${hour}:00`}
                    </div>
                  ))}
                </div>

                {weekDays.map((day) => {
                  const key = dateKey(day);
                  const dayVisits = visits.filter(
                    (visit) => visit.scheduledDate === key,
                  );

                  return (
                    <div
                      key={key}
                      className="relative border-l border-[#E8E8DE]"
                      style={{
                        height: HOUR_HEIGHT * HOURS.length,
                      }}
                    >
                      {HOURS.map((hour) => (
                        <div
                          key={hour}
                          className="absolute left-0 right-0 border-b border-[#E8E8DE]"
                          style={{
                            top: (hour - HOURS[0]) * HOUR_HEIGHT,
                            height: HOUR_HEIGHT,
                          }}
                        />
                      ))}

                      {dayVisits.map((visit) => {
                        const [hour, minute] = visit.scheduledTime
                          .split(":")
                          .map(Number);

                        if (
                          !Number.isFinite(hour) ||
                          !Number.isFinite(minute) ||
                          hour < HOURS[0] ||
                          hour > HOURS[HOURS.length - 1]
                        ) {
                          return null;
                        }

                        const top =
                          (hour - HOURS[0]) * HOUR_HEIGHT +
                          (minute / 60) * HOUR_HEIGHT;

                        const height = Math.max(
                          24,
                          (visit.durationMinutes / 60) *
                            HOUR_HEIGHT,
                        );

                        return (
                          <button
                            key={visit.id}
                            type="button"
                            onClick={() => openEdit(visit)}
                            className={`absolute left-[4px] right-[4px] z-10 overflow-hidden rounded-[4px] p-1 text-left transition hover:brightness-95 ${visitColor(
                              visit.visitType,
                            )}`}
                            style={{ top, height }}
                          >
                            <span className="block text-[8px] font-semibold">
                              {visit.clientName}
                            </span>

                            <span className="mt-1 block text-[7px] opacity-90">
                              {visit.visitType}
                              {visit.propertyReference
                                ? ` · ${visit.propertyReference}`
                                : ""}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        {/* Upcoming visits */}

        <div className="rounded-md border border-[#E9E5D6] bg-[#F7F7ED] p-3 shadow-sm">
          <h2 className="mb-4 text-xs font-bold text-[#142D56]">
            À venir
          </h2>

          {nextVisits.length === 0 ? (
            <p className="text-[9px] text-[#8993A3]">
              Aucune visite à venir.
            </p>
          ) : (
            <div className="flex flex-col gap-4">
              {nextVisits.map((visit) => (
                <button
                  key={visit.id}
                  type="button"
                  onClick={() => openEdit(visit)}
                  className="flex items-start gap-2 text-left"
                >
                  <span
                    className={`mt-1 h-2 w-2 shrink-0 rounded-full ${dotColor(
                      visit.visitType,
                    )}`}
                  />

                  <div>
                    <p className="text-[9px] font-medium text-[#333333]">
                      {visit.clientName}
                    </p>

                    <p className="mt-1 text-[8px] text-[#8993A3]">
                      {formatDateLabel(visit.scheduledDate)} ·{" "}
                      {visit.scheduledTime}
                    </p>

                    <p className="mt-0.5 text-[8px] text-[#8993A3]">
                      {visit.visitType}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* All visits */}

      <section className="mt-4 overflow-x-auto rounded-md border border-[#E9E5D6] bg-[#F7F7ED] shadow-sm">
        <div className="flex items-center justify-between border-b border-[#E8E4D4] px-4 py-3">
          <h2 className="text-sm font-bold text-[#142D56]">
            Toutes les visites
          </h2>

          <span className="text-xs text-[#8792A5]">
            {visits.length} visite(s)
          </span>
        </div>

        <table className="w-full min-w-[760px] border-collapse text-xs">
          <thead>
            <tr className="text-left text-[10px] uppercase tracking-wide text-[#7C8798]">
              <th className="px-4 py-2 font-semibold">Date</th>
              <th className="px-2 py-2 font-semibold">Heure</th>
              <th className="px-2 py-2 font-semibold">Client</th>
              <th className="px-2 py-2 font-semibold">Bien</th>
              <th className="px-2 py-2 font-semibold">Type</th>
              <th className="px-2 py-2 font-semibold">Statut</th>
              <th className="px-4 py-2 text-right font-semibold">
                Actions
              </th>
            </tr>
          </thead>

          <tbody>
            {sortedVisits.length === 0 && (
              <tr>
                <td
                  colSpan={7}
                  className="px-4 py-8 text-center text-[#687995]"
                >
                  Aucune visite enregistrée.
                </td>
              </tr>
            )}

            {sortedVisits.map((visit) => (
              <tr
                key={visit.id}
                className="border-t border-[#ECE9DD]"
              >
                <td className="px-4 py-3 text-[#53627A]">
                  {formatDateLabel(visit.scheduledDate)}
                </td>

                <td className="px-2 py-3 text-[#53627A]">
                  <span className="flex items-center gap-1">
                    <Clock size={12} />
                    {visit.scheduledTime}
                  </span>
                </td>

                <td className="px-2 py-3 font-semibold text-[#142D56]">
                  <span className="flex items-center gap-1">
                    <User size={12} />
                    {visit.clientName}
                  </span>
                </td>

                <td className="px-2 py-3 text-[#53627A]">
                  <span className="flex items-center gap-1">
                    <MapPin size={12} />
                    {visit.propertyReference ?? "—"}
                  </span>
                </td>

                <td className="px-2 py-3 text-[#53627A]">
                  {visit.visitType}
                </td>

                <td className="px-2 py-3">
                  <span
                    className={`rounded-full px-2 py-1 text-[10px] font-semibold ${statusClass(
                      visit.status,
                    )}`}
                  >
                    {visit.status}
                  </span>
                </td>

                <td className="px-4 py-3">
                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => openEdit(visit)}
                      className="text-[#8A713D] hover:text-[#142D56]"
                      title="Modifier la visite"
                    >
                      <Pencil size={14} />
                    </button>

                    <button
                      type="button"
                      disabled={deletingId === visit.id}
                      onClick={() => void removeVisit(visit)}
                      className="text-red-500 hover:text-red-700 disabled:opacity-50"
                      title="Supprimer la visite"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      {/* Create / edit modal */}

      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          onClick={() => setModalOpen(false)}
        >
          <form
            role="dialog"
            aria-modal="true"
            aria-label={
              editing ? "Modifier la visite" : "Ajouter une visite"
            }
            onClick={(event) => event.stopPropagation()}
            onSubmit={saveVisit}
            className="max-h-[92vh] w-full max-w-[560px] overflow-y-auto rounded-xl bg-white p-5 shadow-xl"
          >
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-bold text-[#142D56]">
                {editing
                  ? "Modifier la visite"
                  : "Ajouter une visite"}
              </h2>

              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-full p-1 text-gray-500 hover:bg-gray-100"
                aria-label="Fermer"
              >
                <X size={18} />
              </button>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <label className="text-sm font-medium text-[#53627A]">
                Client
                <select
                  required
                  value={form.clientId}
                  onChange={(event) =>
                    setForm({
                      ...form,
                      clientId: event.target.value,
                    })
                  }
                  className={fieldClass}
                >
                  <option value="">Sélectionner un client</option>
                  {options.clients.map((client) => (
                    <option key={client.id} value={client.id}>
                      {client.label}
                    </option>
                  ))}
                </select>
                {fieldError(formErrors, "client") && (
                  <span className="mt-1 block text-xs text-red-600">
                    {fieldError(formErrors, "client")}
                  </span>
                )}
              </label>

              <label className="text-sm font-medium text-[#53627A]">
                Bien (facultatif)
                <select
                  value={form.propertyId}
                  onChange={(event) =>
                    setForm({
                      ...form,
                      propertyId: event.target.value,
                    })
                  }
                  className={fieldClass}
                >
                  <option value="">Aucun bien</option>
                  {options.properties.map((property) => (
                    <option key={property.id} value={property.id}>
                      {property.label}
                    </option>
                  ))}
                </select>
                {fieldError(formErrors, "property") && (
                  <span className="mt-1 block text-xs text-red-600">
                    {fieldError(formErrors, "property")}
                  </span>
                )}
              </label>

              <label className="text-sm font-medium text-[#53627A]">
                Date
                <input
                  required
                  type="date"
                  value={form.scheduledDate}
                  onChange={(event) =>
                    setForm({
                      ...form,
                      scheduledDate: event.target.value,
                    })
                  }
                  className={fieldClass}
                />
                {fieldError(formErrors, "scheduled_date") && (
                  <span className="mt-1 block text-xs text-red-600">
                    {fieldError(formErrors, "scheduled_date")}
                  </span>
                )}
              </label>

              <label className="text-sm font-medium text-[#53627A]">
                Heure
                <input
                  required
                  type="time"
                  step="60"
                  value={form.scheduledTime}
                  onChange={(event) =>
                    setForm({
                      ...form,
                      scheduledTime: event.target.value,
                    })
                  }
                  className={fieldClass}
                />
                {fieldError(formErrors, "scheduled_time") && (
                  <span className="mt-1 block text-xs text-red-600">
                    {fieldError(formErrors, "scheduled_time")}
                  </span>
                )}
              </label>

              <label className="text-sm font-medium text-[#53627A]">
                Durée (minutes)
                <input
                  required
                  min="1"
                  type="number"
                  value={form.durationMinutes}
                  onChange={(event) =>
                    setForm({
                      ...form,
                      durationMinutes: event.target.value,
                    })
                  }
                  className={fieldClass}
                />
                {fieldError(formErrors, "duration_minutes") && (
                  <span className="mt-1 block text-xs text-red-600">
                    {fieldError(formErrors, "duration_minutes")}
                  </span>
                )}
              </label>

              <label className="text-sm font-medium text-[#53627A]">
                Type
                <select
                  value={form.visitType}
                  onChange={(event) =>
                    setForm({
                      ...form,
                      visitType: event.target
                        .value as VisitForm["visitType"],
                    })
                  }
                  className={fieldClass}
                >
                  {VISIT_TYPE_OPTIONS.map((type) => (
                    <option key={type} value={type}>
                      {type}
                    </option>
                  ))}
                </select>
                {fieldError(formErrors, "visit_type") && (
                  <span className="mt-1 block text-xs text-red-600">
                    {fieldError(formErrors, "visit_type")}
                  </span>
                )}
              </label>

              <label className="text-sm font-medium text-[#53627A]">
                Statut
                <select
                  value={form.status}
                  onChange={(event) =>
                    setForm({
                      ...form,
                      status: event.target
                        .value as VisitForm["status"],
                    })
                  }
                  className={fieldClass}
                >
                  {VISIT_STATUS_OPTIONS.map((status) => (
                    <option key={status} value={status}>
                      {status}
                    </option>
                  ))}
                </select>
                {fieldError(formErrors, "status") && (
                  <span className="mt-1 block text-xs text-red-600">
                    {fieldError(formErrors, "status")}
                  </span>
                )}
              </label>

              <label className="text-sm font-medium text-[#53627A] sm:col-span-2">
                Notes
                <textarea
                  rows={3}
                  value={form.notes}
                  onChange={(event) =>
                    setForm({
                      ...form,
                      notes: event.target.value,
                    })
                  }
                  className={fieldClass}
                />
                {fieldError(formErrors, "notes") && (
                  <span className="mt-1 block text-xs text-red-600">
                    {fieldError(formErrors, "notes")}
                  </span>
                )}
              </label>
            </div>

            {error && (
              <p className="mt-3 text-sm text-red-600">{error}</p>
            )}

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-md border px-4 py-2 text-sm"
              >
                Annuler
              </button>

              <button
                disabled={saving}
                className="rounded-md bg-[#142D56] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
              >
                {saving ? "Enregistrement..." : "Enregistrer"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
