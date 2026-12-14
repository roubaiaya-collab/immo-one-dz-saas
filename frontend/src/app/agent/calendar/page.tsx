"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

import {
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  MapPin,
  Pencil,
  Plus,
  Save,
  Trash2,
  X,
} from "lucide-react";

import {
  apiErrorMessage,
  apiFieldErrors,
} from "@/lib/api/bff-client";
import { allowedVisitStatuses, toVisitForm } from "@/lib/api/agent-adapters";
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
  updateVisitStatus,
} from "@/lib/api/visits";

import type {
  Visit,
  VisitForm,
  VisitOptions,
  VisitStatus,
  VisitType,
} from "@/app/manager/visits/types";

const DAYS = [
  "Lundi",
  "Mardi",
  "Mercredi",
  "Jeudi",
  "Vendredi",
  "Samedi",
  "Dimanche",
];

const MONTHS = [
  "Janvier",
  "Février",
  "Mars",
  "Avril",
  "Mai",
  "Juin",
  "Juillet",
  "Août",
  "Septembre",
  "Octobre",
  "Novembre",
  "Décembre",
];

const STATUS_STYLES: Record<VisitStatus, string> = {
  Confirmée: "bg-[#D9F7CC] text-green-700",
  "À confirmer": "bg-red-100 text-red-600",
  Terminée: "bg-blue-100 text-blue-700",
  Annulée: "bg-gray-100 text-gray-500",
};

const TYPE_STYLES: Record<VisitType, string> = {
  Visite: "bg-[#E4EBF7] text-[#142D56]",
  RDV: "bg-[#F6ECD6] text-[#8A641F]",
  Relance: "bg-[#E1F5E6] text-green-700",
  Réunion: "bg-[#EFEAF7] text-[#5B4A7A]",
};

const fieldClass =
  "w-full rounded-xl border border-gray-200 px-4 py-3 text-sm text-[#142D56] outline-none focus:border-[#CBA45C]";

function pad(value: number): string {
  return String(value).padStart(2, "0");
}

function dateKey(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(
    date.getDate(),
  )}`;
}

function todayKey(): string {
  return dateKey(new Date());
}

function parseDateKey(value: string): Date {
  return new Date(`${value}T00:00:00`);
}

function formatDateLabel(value: string): string {
  return parseDateKey(value).toLocaleDateString("fr-FR", {
    day: "numeric",
    month: "long",
  });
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

export default function AgentCalendarPage() {
  const [visits, setVisits] = useState<Visit[]>([]);
  const [options, setOptions] = useState<VisitOptions>({
    clients: [],
    properties: [],
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [currentDate, setCurrentDate] = useState(
    () => new Date(new Date().getFullYear(), new Date().getMonth(), 1),
  );
  const [selectedDate, setSelectedDate] = useState(() => todayKey());

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Visit | null>(null);
  const [form, setForm] = useState<VisitForm>(EMPTY_VISIT);
  const [formErrors, setFormErrors] = useState<
    Record<string, string[]>
  >({});
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [statusUpdatingId, setStatusUpdatingId] = useState<string | null>(
    null,
  );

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

  const calendarDays = useMemo(() => {
    const year = currentDate.getFullYear();
    const month = currentDate.getMonth();

    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);
    const startDay = (firstDay.getDay() + 6) % 7;

    const days: (number | null)[] = [];

    for (let index = 0; index < startDay; index += 1) {
      days.push(null);
    }

    for (let day = 1; day <= lastDay.getDate(); day += 1) {
      days.push(day);
    }

    return days;
  }, [currentDate]);

  const selectedVisits = useMemo(
    () =>
      visits
        .filter((visit) => visit.scheduledDate === selectedDate)
        .sort((first, second) =>
          first.scheduledTime.localeCompare(second.scheduledTime),
        ),
    [selectedDate, visits],
  );

  function visitsCount(day: number): number {
    const key = dateKey(
      new Date(currentDate.getFullYear(), currentDate.getMonth(), day),
    );

    return visits.filter((visit) => visit.scheduledDate === key).length;
  }

  function changeMonth(direction: number) {
    setCurrentDate(
      (previous) =>
        new Date(previous.getFullYear(), previous.getMonth() + direction, 1),
    );
  }

  function selectDate(date: string) {
    setSelectedDate(date);
  }

  function openCreate() {
    setEditing(null);
    setForm({
      ...EMPTY_VISIT,
      scheduledDate: selectedDate,
      clientId: options.clients[0]?.id ?? "",
    });
    setFormErrors({});
    setError("");
    setModalOpen(true);
  }

  function openEdit(visit: Visit) {
    setEditing(visit);
    setForm(toVisitForm(visit));
    setFormErrors({});
    setError("");
    setModalOpen(true);
  }

  function closeModal() {
    setModalOpen(false);
    setEditing(null);
    setFormErrors({});
  }

  async function saveVisit(event: React.FormEvent<HTMLFormElement>) {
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

      closeModal();
      setSelectedDate(form.scheduledDate);
      setCurrentDate(
        new Date(
          parseDateKey(form.scheduledDate).getFullYear(),
          parseDateKey(form.scheduledDate).getMonth(),
          1,
        ),
      );
      setNotice(
        isEdit
          ? "La visite a été modifiée avec succès."
          : "La visite a été ajoutée avec succès.",
      );
      await loadData(false);
    } catch (saveError) {
      setError(
        apiErrorMessage(saveError, "Impossible d'enregistrer la visite."),
      );
      setFormErrors(apiFieldErrors(saveError));
    } finally {
      setSaving(false);
    }
  }

  async function changeStatus(visit: Visit, status: VisitStatus) {
    try {
      setStatusUpdatingId(visit.id);
      setError("");
      await updateVisitStatus(visit.id, status);
      setNotice(`Le statut de la visite est maintenant « ${status} ».`);
      await loadData(false);
    } catch (statusError) {
      setError(
        apiErrorMessage(
          statusError,
          "Impossible de modifier le statut de la visite.",
        ),
      );
    } finally {
      setStatusUpdatingId(null);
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

  const statusOptions = editing
    ? allowedVisitStatuses(editing.status)
    : VISIT_STATUS_OPTIONS;

  return (
    <div className="min-h-screen bg-[#F7F7ED]">
      {/* Page Header */}
      <div className="bg-[#142D56] px-6 py-7 md:px-8">
        <h1 className="text-2xl font-bold text-white">
          Calendrier des visites
        </h1>

        <p className="mt-2 text-sm text-white/80">
          Organisez et suivez vos rendez-vous clients.
        </p>
      </div>

      {notice && (
        <div
          role="status"
          className="mx-5 mt-4 rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-700 md:mx-8"
        >
          {notice}
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="mx-5 mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 md:mx-8"
        >
          <span>{error}</span>

          <button
            type="button"
            onClick={() => void loadData()}
            className="rounded-lg border border-red-300 px-3 py-1.5 text-xs font-semibold hover:bg-red-100"
          >
            Réessayer
          </button>
        </div>
      )}

      {/* Calendar */}
      <div className="border-b border-gray-300 bg-[#F5F5F5] px-5 py-5 md:px-8">
        {/* Month navigation */}
        <div className="mb-4 flex items-center justify-between border-b border-gray-300 pb-3">
          <h2 className="text-lg font-bold capitalize text-gray-900">
            {MONTHS[currentDate.getMonth()]} {currentDate.getFullYear()}
          </h2>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => changeMonth(-1)}
              aria-label="Mois précédent"
              className="rounded-lg p-1 text-[#142D56] transition hover:bg-gray-200"
            >
              <ChevronLeft size={20} />
            </button>

            <button
              type="button"
              onClick={() => changeMonth(1)}
              aria-label="Mois suivant"
              className="rounded-lg p-1 text-[#142D56] transition hover:bg-gray-200"
            >
              <ChevronRight size={20} />
            </button>
          </div>
        </div>

        {/* Days names */}
        <div className="grid grid-cols-7 gap-2">
          {DAYS.map((day) => (
            <div
              key={day}
              className="pb-2 text-center text-[11px] font-semibold text-[#142D56]"
            >
              {day}
            </div>
          ))}
        </div>

        {/* Calendar grid */}
        <div className="grid grid-cols-7 gap-2">
          {calendarDays.map((day, index) => {
            if (day === null) {
              return <div key={`empty-${index}`} className="min-h-[42px]" />;
            }

            const key = dateKey(
              new Date(
                currentDate.getFullYear(),
                currentDate.getMonth(),
                day,
              ),
            );

            const isSelected = selectedDate === key;
            const count = visitsCount(day);

            return (
              <button
                key={key}
                type="button"
                onClick={() => selectDate(key)}
                className={`relative flex min-h-[42px] flex-col items-center justify-center rounded-xl text-xs font-semibold transition ${
                  isSelected
                    ? "bg-[#CBA45C] text-[#142D56] shadow-sm"
                    : "bg-white text-[#142D56] hover:bg-[#E8EAF0]"
                }`}
              >
                {day}

                {count > 0 && (
                  <span
                    className={`absolute bottom-1 h-1 w-1 rounded-full ${
                      isSelected ? "bg-white" : "bg-[#CBA45C]"
                    }`}
                  />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Visits section */}
      <div>
        {/* Visits title */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E9E1C8] bg-[#FFFBE8] px-6 py-3 md:px-8">
          <h2 className="text-sm font-semibold text-[#142D56]">
            Visites du {formatDateLabel(selectedDate)}
          </h2>

          <button
            type="button"
            onClick={openCreate}
            aria-label="Ajouter une visite"
            className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#CBA45C] text-[#142D56] transition hover:bg-[#B58A3D]"
          >
            <Plus size={21} />
          </button>
        </div>

        {/* Visits list */}
        <div className="px-5 py-5 md:px-8">
          {loading ? (
            <div className="rounded-xl bg-white p-8 text-center text-sm text-gray-500">
              Chargement des visites...
            </div>
          ) : selectedVisits.length === 0 ? (
            <div className="rounded-2xl border border-gray-100 bg-white px-6 py-10 text-center shadow-sm">
              <CalendarDays
                size={38}
                className="mx-auto mb-3 text-[#CBA45C]"
              />

              <h3 className="font-bold text-[#142D56]">
                Aucune visite prévue
              </h3>

              <p className="mt-2 text-sm text-gray-500">
                Aucune visite n&apos;est programmée pour cette journée.
              </p>

              <button
                type="button"
                onClick={openCreate}
                className="mt-4 rounded-xl bg-[#142D56] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#1d3c70]"
              >
                Ajouter une visite
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              {selectedVisits.map((visit) => (
                <div
                  key={visit.id}
                  className="rounded-2xl border border-gray-100 bg-white p-4 shadow-sm transition hover:shadow-md"
                >
                  {/* Visit top */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="flex items-center gap-2 text-base font-bold text-gray-900">
                        <Clock size={17} className="text-[#CBA45C]" />
                        {visit.scheduledTime} – {visit.clientName}
                      </h3>

                      <div className="mt-2 flex flex-wrap items-center gap-2">
                        <span
                          className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${TYPE_STYLES[visit.visitType]}`}
                        >
                          {visit.visitType}
                        </span>

                        <span className="flex items-center gap-1 text-xs text-gray-500">
                          <MapPin size={12} />
                          {visit.propertyReference ||
                            "Aucun bien associé"}
                        </span>

                        <span className="text-xs text-gray-500">
                          {visit.durationMinutes} min
                        </span>
                      </div>

                      {visit.notes && (
                        <p className="mt-2 whitespace-pre-line text-xs text-gray-500">
                          {visit.notes}
                        </p>
                      )}
                    </div>

                    <span
                      className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold ${STATUS_STYLES[visit.status]}`}
                    >
                      {visit.status}
                    </span>
                  </div>

                  {/* Visit actions */}
                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-gray-100 pt-3">
                    <div className="flex flex-wrap items-center gap-2">
                      {visit.status === "À confirmer" && (
                        <button
                          type="button"
                          onClick={() =>
                            void changeStatus(visit, "Confirmée")
                          }
                          disabled={statusUpdatingId === visit.id}
                          className="flex items-center gap-1 rounded-lg bg-green-50 px-3 py-2 text-xs font-semibold text-green-700 hover:bg-green-100 disabled:opacity-60"
                        >
                          <Check size={14} />
                          Confirmer
                        </button>
                      )}

                      {visit.status === "Confirmée" && (
                        <button
                          type="button"
                          onClick={() =>
                            void changeStatus(visit, "Terminée")
                          }
                          disabled={statusUpdatingId === visit.id}
                          className="rounded-lg bg-blue-50 px-3 py-2 text-xs font-semibold text-blue-700 hover:bg-blue-100 disabled:opacity-60"
                        >
                          Terminer la visite
                        </button>
                      )}

                      {(visit.status === "À confirmer" ||
                        visit.status === "Confirmée") && (
                        <button
                          type="button"
                          onClick={() =>
                            void changeStatus(visit, "Annulée")
                          }
                          disabled={statusUpdatingId === visit.id}
                          className="rounded-lg bg-gray-100 px-3 py-2 text-xs font-semibold text-gray-600 hover:bg-gray-200 disabled:opacity-60"
                        >
                          Annuler
                        </button>
                      )}
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEdit(visit)}
                        aria-label="Modifier la visite"
                        className="rounded-lg p-2 text-gray-400 transition hover:bg-[#F1F4F9] hover:text-[#142D56]"
                      >
                        <Pencil size={16} />
                      </button>

                      <button
                        type="button"
                        onClick={() => void removeVisit(visit)}
                        disabled={deletingId === visit.id}
                        aria-label="Supprimer la visite"
                        className="rounded-lg p-2 text-gray-400 transition hover:bg-red-50 hover:text-red-600 disabled:opacity-60"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Visit modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-[#142D56]/50 p-4 backdrop-blur-sm">
          <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl md:p-8">
            {/* Modal header */}
            <div className="mb-7 flex items-center justify-between">
              <div>
                <h2 className="text-2xl font-bold text-[#142D56]">
                  {editing ? "Modifier la visite" : "Ajouter une visite"}
                </h2>

                <p className="mt-1 text-sm text-gray-500">
                  {editing
                    ? "Mettez à jour les informations du rendez-vous."
                    : "Planifiez un nouveau rendez-vous client."}
                </p>
              </div>

              <button
                type="button"
                onClick={closeModal}
                aria-label="Fermer"
                className="rounded-lg p-2 text-gray-500 hover:bg-gray-100"
              >
                <X size={22} />
              </button>
            </div>

            {/* Form */}
            <form onSubmit={saveVisit}>
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label
                    htmlFor="visit-client"
                    className="mb-2 block text-sm font-semibold text-[#142D56]"
                  >
                    Client *
                  </label>

                  <select
                    id="visit-client"
                    value={form.clientId}
                    onChange={(event) =>
                      setForm({ ...form, clientId: event.target.value })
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
                </div>

                <div className="sm:col-span-2">
                  <label
                    htmlFor="visit-property"
                    className="mb-2 block text-sm font-semibold text-[#142D56]"
                  >
                    Bien immobilier
                  </label>

                  <select
                    id="visit-property"
                    value={form.propertyId}
                    onChange={(event) =>
                      setForm({ ...form, propertyId: event.target.value })
                    }
                    className={fieldClass}
                  >
                    <option value="">Aucun bien associé</option>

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
                </div>

                <div>
                  <label
                    htmlFor="visit-date"
                    className="mb-2 block text-sm font-semibold text-[#142D56]"
                  >
                    Date *
                  </label>

                  <input
                    id="visit-date"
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
                </div>

                <div>
                  <label
                    htmlFor="visit-time"
                    className="mb-2 block text-sm font-semibold text-[#142D56]"
                  >
                    Heure *
                  </label>

                  <input
                    id="visit-time"
                    type="time"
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
                </div>

                <div>
                  <label
                    htmlFor="visit-duration"
                    className="mb-2 block text-sm font-semibold text-[#142D56]"
                  >
                    Durée (minutes) *
                  </label>

                  <input
                    id="visit-duration"
                    type="number"
                    min={1}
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
                </div>

                <div>
                  <label
                    htmlFor="visit-type"
                    className="mb-2 block text-sm font-semibold text-[#142D56]"
                  >
                    Type *
                  </label>

                  <select
                    id="visit-type"
                    value={form.visitType}
                    onChange={(event) =>
                      setForm({
                        ...form,
                        visitType: event.target.value as VisitType,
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
                </div>

                <div>
                  <label
                    htmlFor="visit-status"
                    className="mb-2 block text-sm font-semibold text-[#142D56]"
                  >
                    Statut *
                  </label>

                  <select
                    id="visit-status"
                    value={form.status}
                    onChange={(event) =>
                      setForm({
                        ...form,
                        status: event.target.value as VisitStatus,
                      })
                    }
                    className={fieldClass}
                  >
                    {statusOptions.map((status) => (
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
                </div>

                <div className="sm:col-span-2">
                  <label
                    htmlFor="visit-notes"
                    className="mb-2 block text-sm font-semibold text-[#142D56]"
                  >
                    Notes
                  </label>

                  <textarea
                    id="visit-notes"
                    rows={3}
                    value={form.notes}
                    onChange={(event) =>
                      setForm({ ...form, notes: event.target.value })
                    }
                    placeholder="Informations utiles pour ce rendez-vous..."
                    className={fieldClass}
                  />

                  {fieldError(formErrors, "notes") && (
                    <span className="mt-1 block text-xs text-red-600">
                      {fieldError(formErrors, "notes")}
                    </span>
                  )}
                </div>
              </div>

              {error && (
                <p
                  role="alert"
                  className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
                >
                  {error}
                </p>
              )}

              {/* Modal actions */}
              <div className="mt-8 flex justify-end gap-3 border-t border-gray-100 pt-5">
                <button
                  type="button"
                  onClick={closeModal}
                  className="rounded-xl border border-gray-200 px-5 py-3 text-sm font-semibold text-gray-600 hover:bg-gray-50"
                >
                  Annuler
                </button>

                <button
                  type="submit"
                  disabled={saving}
                  className="flex items-center gap-2 rounded-xl bg-[#142D56] px-6 py-3 text-sm font-semibold text-white transition hover:bg-[#1d3c70] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <Save size={16} />
                  {saving
                    ? "Enregistrement..."
                    : editing
                      ? "Enregistrer les modifications"
                      : "Ajouter"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
