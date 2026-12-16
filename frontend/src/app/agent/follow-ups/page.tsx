"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";

import {
  BellRing,
  CalendarClock,
  History,
  Mail,
  Phone,
  Plus,
  X,
} from "lucide-react";

import type {
  Client,
  FollowUpStatus,
} from "@/app/manager/clients/types";
import type {
  Visit,
  VisitForm,
  VisitOptions,
  VisitStatus,
} from "@/app/manager/visits/types";
import { updateAgentClient } from "@/lib/api/agent-clients";
import {
  apiErrorMessage,
  apiFieldErrors,
} from "@/lib/api/bff-client";
import { getClients } from "@/lib/api/clients";
import {
  buildRelanceForm,
  getFollowUpClients,
  getNextRelanceByClient,
  getRelanceTasks,
  nextVisitStatusActions,
} from "@/lib/api/interactions";
import { FOLLOW_UP_OPTIONS } from "@/lib/api/manager-adapters";
import {
  createVisit,
  getVisitOptions,
  getVisits,
  updateVisitStatus,
} from "@/lib/api/visits";

const fieldClass =
  "w-full rounded-xl border border-gray-200 px-4 py-3 text-sm text-[#142D56] outline-none focus:border-[#CBA45C]";

const STATUS_STYLES: Record<VisitStatus, string> = {
  "À confirmer": "bg-red-100 text-red-600",
  Confirmée: "bg-green-50 text-green-700",
  Terminée: "bg-blue-50 text-blue-700",
  Annulée: "bg-gray-100 text-gray-500",
};

const FOLLOW_UP_STYLES: Record<FollowUpStatus, string> = {
  Nouveau: "bg-blue-50 text-blue-700",
  "En cours": "bg-amber-50 text-amber-700",
  "À relancer": "bg-red-50 text-red-600",
  Converti: "bg-green-50 text-green-700",
};

function pad(value: number): string {
  return String(value).padStart(2, "0");
}

function todayKey(): string {
  const now = new Date();
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(
    now.getDate(),
  )}`;
}

function formatDateLabel(value: string): string {
  return new Date(`${value}T00:00:00`).toLocaleDateString("fr-FR", {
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

export default function AgentFollowUpsPage() {
  const [clients, setClients] = useState<Client[]>([]);
  const [visits, setVisits] = useState<Visit[]>([]);
  const [options, setOptions] = useState<VisitOptions>({
    clients: [],
    properties: [],
  });

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [updatingClientId, setUpdatingClientId] = useState<
    string | null
  >(null);
  const [updatingVisitId, setUpdatingVisitId] = useState<
    string | null
  >(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState<VisitForm>(() =>
    buildRelanceForm("", todayKey()),
  );
  const [formErrors, setFormErrors] = useState<
    Record<string, string[]>
  >({});
  const [saving, setSaving] = useState(false);

  /* ---------- Load ---------- */

  const loadData = useCallback(async (showLoading = true) => {
    if (showLoading) setLoading(true);

    try {
      const [clientRows, visitRows, visitOptions] =
        await Promise.all([
          getClients(),
          getVisits(),
          getVisitOptions(),
        ]);

      setClients(clientRows);
      setVisits(visitRows);
      setOptions(visitOptions);
      setError("");
    } catch (loadError) {
      setError(
        apiErrorMessage(
          loadError,
          "Impossible de charger les relances et le suivi.",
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

  const followUpClients = useMemo(
    () => getFollowUpClients(clients),
    [clients],
  );

  const relanceTasks = useMemo(
    () => getRelanceTasks(visits),
    [visits],
  );

  const nextRelanceByClient = useMemo(
    () => getNextRelanceByClient(visits),
    [visits],
  );

  const relanceHistory = useMemo(
    () =>
      visits
        .filter((visit) => visit.visitType === "Relance")
        .sort((first, second) =>
          `${second.scheduledDate}T${second.scheduledTime}`.localeCompare(
            `${first.scheduledDate}T${first.scheduledTime}`,
          ),
        ),
    [visits],
  );

  /* ---------- Follow-up update ---------- */

  async function changeFollowUp(
    client: Client,
    followUpStatus: FollowUpStatus,
  ) {
    try {
      setUpdatingClientId(client.id);
      setError("");

      const updated = await updateAgentClient(
        client.id,
        followUpStatus,
        client.notes,
      );

      setClients((current) =>
        current.map((row) =>
          row.id === updated.id ? updated : row,
        ),
      );
      setNotice(
        `Le suivi de ${updated.name} a été mis à jour (${updated.followUpStatus}).`,
      );
    } catch (updateError) {
      setError(
        apiErrorMessage(
          updateError,
          "Impossible de mettre à jour le suivi du client.",
        ),
      );
    } finally {
      setUpdatingClientId(null);
    }
  }

  /* ---------- Relance status transition ---------- */

  async function changeVisitStatus(
    visit: Visit,
    status: VisitStatus,
  ) {
    if (!nextVisitStatusActions(visit).includes(status)) return;

    try {
      setUpdatingVisitId(visit.id);
      setError("");

      await updateVisitStatus(visit.id, status);
      setNotice(
        `La relance de ${visit.clientName} est maintenant « ${status} ».`,
      );
      await loadData(false);
    } catch (updateError) {
      setError(
        apiErrorMessage(
          updateError,
          "Impossible de modifier le statut de la relance.",
        ),
      );
    } finally {
      setUpdatingVisitId(null);
    }
  }

  /* ---------- Plan a relance ---------- */

  function openPlanRelance(clientId?: string) {
    setForm(
      buildRelanceForm(
        clientId ?? options.clients[0]?.id ?? "",
        todayKey(),
      ),
    );
    setFormErrors({});
    setError("");
    setModalOpen(true);
  }

  async function saveRelance(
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

    try {
      setSaving(true);

      await createVisit(form);

      setModalOpen(false);
      setNotice("La relance a été planifiée avec succès.");
      await loadData(false);
    } catch (saveError) {
      setError(
        apiErrorMessage(
          saveError,
          "Impossible de planifier la relance.",
        ),
      );
      setFormErrors(apiFieldErrors(saveError));
    } finally {
      setSaving(false);
    }
  }

  /* ---------- Loading ---------- */

  if (loading) {
    return (
      <div className="flex min-h-[400px] items-center justify-center bg-[#F7F7ED]">
        <p className="text-sm text-[#687995]">
          Chargement des relances...
        </p>
      </div>
    );
  }

  /* ---------- Render ---------- */

  return (
    <div className="min-h-screen bg-[#F7F7ED]">
      <div className="bg-[#142D56] px-6 py-7 md:px-8">
        <h1 className="text-2xl font-bold text-white">
          Relances &amp; suivi
        </h1>

        <p className="mt-2 text-sm text-white/80">
          Clients à relancer et relances planifiées de votre agence.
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

      <div className="px-5 py-6 md:px-8">
        <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
            <p className="text-sm text-gray-500">
              Relances à effectuer
            </p>

            <p className="mt-2 text-3xl font-bold text-[#142D56]">
              {followUpClients.length}
            </p>
          </div>

          <div className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
            <p className="text-sm text-gray-500">
              Relances planifiées
            </p>

            <p className="mt-2 text-3xl font-bold text-[#142D56]">
              {relanceTasks.length}
            </p>
          </div>

          <div className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
            <p className="text-sm text-gray-500">
              Clients de l&apos;agence
            </p>

            <p className="mt-2 text-3xl font-bold text-[#142D56]">
              {clients.length}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-2">
          {/* Follow-up clients */}

          <section className="rounded-2xl border border-gray-100 bg-white shadow-sm">
            <div className="flex items-center justify-between border-b border-gray-100 px-5 py-4">
              <div className="flex items-center gap-2">
                <BellRing size={18} className="text-[#B58A3D]" />

                <h2 className="font-bold text-[#142D56]">
                  Clients à relancer
                </h2>
              </div>

              <span className="text-xs text-gray-500">
                {followUpClients.length} client(s)
              </span>
            </div>

            {clients.length === 0 ? (
              <p className="px-5 py-10 text-center text-sm text-gray-500">
                Aucun client enregistré par l&apos;agence.
              </p>
            ) : followUpClients.length === 0 ? (
              <p className="px-5 py-10 text-center text-sm text-gray-500">
                Aucun client n&apos;est actuellement à relancer.
              </p>
            ) : (
              <div className="divide-y divide-gray-100">
                {followUpClients.map((client) => {
                  const nextRelance = nextRelanceByClient.get(
                    client.id,
                  );

                  return (
                    <div key={client.id} className="px-5 py-4">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-[#142D56]">
                            {client.name}
                          </p>

                          <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-gray-500">
                            <span className="flex items-center gap-1">
                              <Phone size={12} />
                              {client.phone}
                            </span>

                            <span className="flex items-center gap-1">
                              <Mail size={12} />
                              {client.email}
                            </span>
                          </div>

                          {client.notes && (
                            <p className="mt-1 text-xs text-gray-500">
                              {client.notes}
                            </p>
                          )}

                          <p className="mt-1 text-xs text-gray-400">
                            {nextRelance
                              ? `Relance prévue le ${formatDateLabel(
                                  nextRelance.scheduledDate,
                                )} à ${nextRelance.scheduledTime}`
                              : "Aucune relance planifiée"}
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <select
                            value={client.followUpStatus}
                            disabled={
                              updatingClientId === client.id
                            }
                            onChange={(event) =>
                              void changeFollowUp(
                                client,
                                event.target
                                  .value as FollowUpStatus,
                              )
                            }
                            aria-label={`Statut de suivi de ${client.name}`}
                            className={`rounded-full border-0 px-3 py-1.5 text-xs font-semibold disabled:opacity-50 ${FOLLOW_UP_STYLES[client.followUpStatus]}`}
                          >
                            {FOLLOW_UP_OPTIONS.map((option) => (
                              <option
                                key={option.value}
                                value={option.value}
                              >
                                {option.label}
                              </option>
                            ))}
                          </select>

                          <button
                            type="button"
                            onClick={() =>
                              openPlanRelance(client.id)
                            }
                            className="flex items-center gap-1 rounded-lg bg-[#142D56] px-3 py-2 text-xs font-semibold text-white hover:bg-[#1d3c70]"
                          >
                            <CalendarClock size={14} />
                            Planifier
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Planned relances */}

          <section className="rounded-2xl border border-gray-100 bg-white shadow-sm">
            <div className="flex items-center justify-between border-b border-gray-100 px-5 py-4">
              <div className="flex items-center gap-2">
                <CalendarClock size={18} className="text-[#B58A3D]" />

                <h2 className="font-bold text-[#142D56]">
                  Relances planifiées
                </h2>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-xs text-gray-500">
                  {relanceTasks.length} relance(s)
                </span>

                <button
                  type="button"
                  onClick={() => openPlanRelance()}
                  disabled={options.clients.length === 0}
                  aria-label="Planifier une relance"
                  className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#CBA45C] text-[#142D56] hover:bg-[#B58A3D] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Plus size={17} />
                </button>
              </div>
            </div>

            {relanceTasks.length === 0 ? (
              <p className="px-5 py-10 text-center text-sm text-gray-500">
                Aucune relance planifiée.
              </p>
            ) : (
              <div className="divide-y divide-gray-100">
                {relanceTasks.map((visit) => {
                  const actions = nextVisitStatusActions(visit);

                  return (
                    <div key={visit.id} className="px-5 py-4">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-[#142D56]">
                            {visit.clientName}
                          </p>

                          <p className="mt-1 text-xs text-gray-500">
                            {formatDateLabel(visit.scheduledDate)} ·{" "}
                            {visit.scheduledTime} ·{" "}
                            {visit.durationMinutes} min
                            {visit.propertyReference
                              ? ` · ${visit.propertyReference}`
                              : ""}
                          </p>

                          {visit.notes && (
                            <p className="mt-1 text-xs text-gray-500">
                              {visit.notes}
                            </p>
                          )}
                        </div>

                        <span
                          className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold ${STATUS_STYLES[visit.status]}`}
                        >
                          {visit.status}
                        </span>
                      </div>

                      {actions.length > 0 && (
                        <div className="mt-3 flex flex-wrap gap-2">
                          {actions.map((status) => (
                            <button
                              key={status}
                              type="button"
                              disabled={
                                updatingVisitId === visit.id
                              }
                              onClick={() =>
                                void changeVisitStatus(visit, status)
                              }
                              className="rounded-lg border border-gray-200 px-3 py-1.5 text-xs font-semibold text-[#142D56] hover:bg-[#F1F2F5] disabled:opacity-50"
                            >
                              {status}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>

        {/* Relance history */}

        <section className="mt-5 overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-sm">
          <div className="flex items-center gap-2 border-b border-gray-100 px-5 py-4">
            <History size={18} className="text-[#B58A3D]" />

            <h2 className="font-bold text-[#142D56]">
              Historique des relances
            </h2>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[620px] border-collapse text-sm">
              <thead>
                <tr className="text-left text-xs uppercase tracking-wide text-gray-500">
                  <th className="px-5 py-3 font-semibold">Date</th>
                  <th className="px-3 py-3 font-semibold">Heure</th>
                  <th className="px-3 py-3 font-semibold">Client</th>
                  <th className="px-3 py-3 font-semibold">Bien</th>
                  <th className="px-3 py-3 font-semibold">Statut</th>
                  <th className="px-5 py-3 font-semibold">Notes</th>
                </tr>
              </thead>

              <tbody>
                {relanceHistory.length === 0 && (
                  <tr>
                    <td
                      colSpan={6}
                      className="px-5 py-8 text-center text-gray-500"
                    >
                      Aucune relance enregistrée.
                    </td>
                  </tr>
                )}

                {relanceHistory.map((visit) => (
                  <tr
                    key={visit.id}
                    className="border-t border-gray-100"
                  >
                    <td className="px-5 py-3 text-gray-600">
                      {formatDateLabel(visit.scheduledDate)}
                    </td>

                    <td className="px-3 py-3 text-gray-600">
                      {visit.scheduledTime}
                    </td>

                    <td className="px-3 py-3 font-semibold text-[#142D56]">
                      {visit.clientName}
                    </td>

                    <td className="px-3 py-3 text-gray-600">
                      {visit.propertyReference ?? "—"}
                    </td>

                    <td className="px-3 py-3">
                      <span
                        className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${STATUS_STYLES[visit.status]}`}
                      >
                        {visit.status}
                      </span>
                    </td>

                    <td className="max-w-[220px] truncate px-5 py-3 text-gray-600">
                      {visit.notes || "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      {/* Plan relance modal */}

      {modalOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-[#142D56]/50 p-4 backdrop-blur-sm">
          <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl md:p-8">
            <div className="mb-6 flex items-center justify-between">
              <h2 className="text-2xl font-bold text-[#142D56]">
                Planifier une relance
              </h2>

              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Fermer"
                className="rounded-lg p-2 text-gray-500 hover:bg-gray-100"
              >
                <X size={22} />
              </button>
            </div>

            <form onSubmit={saveRelance}>
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label
                    htmlFor="relance-client"
                    className="mb-2 block text-sm font-semibold text-[#142D56]"
                  >
                    Client *
                  </label>

                  <select
                    id="relance-client"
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
                </div>

                <div className="sm:col-span-2">
                  <label
                    htmlFor="relance-property"
                    className="mb-2 block text-sm font-semibold text-[#142D56]"
                  >
                    Bien immobilier
                  </label>

                  <select
                    id="relance-property"
                    value={form.propertyId}
                    onChange={(event) =>
                      setForm({
                        ...form,
                        propertyId: event.target.value,
                      })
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
                    htmlFor="relance-date"
                    className="mb-2 block text-sm font-semibold text-[#142D56]"
                  >
                    Date *
                  </label>

                  <input
                    id="relance-date"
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
                    htmlFor="relance-time"
                    className="mb-2 block text-sm font-semibold text-[#142D56]"
                  >
                    Heure *
                  </label>

                  <input
                    id="relance-time"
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
                    htmlFor="relance-duration"
                    className="mb-2 block text-sm font-semibold text-[#142D56]"
                  >
                    Durée (minutes) *
                  </label>

                  <input
                    id="relance-duration"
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

                <div className="sm:col-span-2">
                  <label
                    htmlFor="relance-notes"
                    className="mb-2 block text-sm font-semibold text-[#142D56]"
                  >
                    Notes
                  </label>

                  <textarea
                    id="relance-notes"
                    rows={3}
                    value={form.notes}
                    onChange={(event) =>
                      setForm({
                        ...form,
                        notes: event.target.value,
                      })
                    }
                    placeholder="Objet de la relance, informations utiles..."
                    className={fieldClass}
                  />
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

              <div className="mt-8 flex justify-end gap-3 border-t border-gray-100 pt-5">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-xl border border-gray-200 px-5 py-3 text-sm font-semibold text-gray-600 hover:bg-gray-50"
                >
                  Annuler
                </button>

                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-xl bg-[#142D56] px-6 py-3 text-sm font-semibold text-white transition hover:bg-[#1d3c70] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {saving ? "Enregistrement..." : "Planifier"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
