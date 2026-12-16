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
  ListChecks,
  Mail,
  Phone,
  Plus,
  Search,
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
import {
  apiErrorMessage,
  apiFieldErrors,
} from "@/lib/api/bff-client";
import {
  getClients,
  updateClientFollowUp,
} from "@/lib/api/clients";
import {
  buildRelanceForm,
  filterInteractions,
  getFollowUpClients,
  getRelanceTasks,
  nextVisitStatusActions,
  type InteractionTypeFilter,
} from "@/lib/api/interactions";
import {
  FOLLOW_UP_OPTIONS,
  VISIT_TYPE_OPTIONS,
} from "@/lib/api/manager-adapters";
import {
  createVisit,
  getVisitOptions,
  getVisits,
  updateVisitStatus,
} from "@/lib/api/visits";

const fieldClass =
  "mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm outline-none focus:border-[#B58A3D]";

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
    weekday: "short",
    day: "numeric",
    month: "short",
  });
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

function followUpClass(status: FollowUpStatus): string {
  switch (status) {
    case "Nouveau":
      return "bg-[#DCE6F5] text-[#3B5B8C]";

    case "En cours":
      return "bg-[#FBE8B8] text-[#D18B16]";

    case "À relancer":
      return "bg-[#F8D7DA] text-[#B02A37]";

    case "Converti":
      return "bg-[#CDEFD0] text-[#2E8B3E]";
  }
}

function fieldError(
  errors: Record<string, string[]>,
  field: string,
): string | undefined {
  return errors[field]?.[0];
}

export default function InteractionsPage() {
  const [clients, setClients] = useState<Client[]>([]);
  const [visits, setVisits] = useState<Visit[]>([]);
  const [options, setOptions] = useState<VisitOptions>({
    clients: [],
    properties: [],
  });

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] =
    useState<InteractionTypeFilter>("Tous");

  const [updatingFollowUpId, setUpdatingFollowUpId] = useState<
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
          "Impossible de charger les interactions et les tâches.",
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

  const interactions = useMemo(
    () => filterInteractions(visits, { search, visitType: typeFilter }),
    [visits, search, typeFilter],
  );

  const clientsById = useMemo(() => {
    const map = new Map<string, Client>();
    for (const client of clients) map.set(client.id, client);
    return map;
  }, [clients]);

  /* ---------- Follow-up update ---------- */

  async function changeFollowUp(
    client: Client,
    followUpStatus: FollowUpStatus,
  ) {
    try {
      setUpdatingFollowUpId(client.id);
      setError("");

      const updated = await updateClientFollowUp(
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
      setUpdatingFollowUpId(null);
    }
  }

  /* ---------- Visit status transition ---------- */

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
      <div className="flex min-h-[400px] items-center justify-center bg-[#FFFBE8]">
        <p className="text-sm text-[#687995]">
          Chargement des interactions...
        </p>
      </div>
    );
  }

  /* ---------- Render ---------- */

  return (
    <div className="min-h-screen bg-[#FFFBE8] px-4 py-5 md:px-6">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#142D56]">
            Interactions et tâches
          </h1>

          <p className="text-sm text-[#687995]">
            Relances clients et échanges planifiés de l&apos;agence.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => openPlanRelance()}
            disabled={options.clients.length === 0}
            className="flex items-center gap-1 rounded-full bg-[#142D56] px-4 py-1.5 text-sm font-semibold text-white hover:bg-[#203D6B] disabled:cursor-not-allowed disabled:opacity-50"
            title={
              options.clients.length === 0
                ? "Créez un client avant de planifier une relance."
                : "Planifier une relance"
            }
          >
            <Plus size={14} />
            Planifier une relance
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
        <div className="mb-4 flex items-center justify-between gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-2 text-sm text-red-700">
          <span>{error}</span>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => void loadData()}
              className="rounded-md border border-red-300 px-2 py-1 text-xs font-semibold hover:bg-red-100"
            >
              Réessayer
            </button>

            <button
              type="button"
              onClick={() => setError("")}
              aria-label="Fermer le message"
            >
              <X size={16} />
            </button>
          </div>
        </div>
      )}

      <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="flex items-center gap-3 rounded-md border border-[#E9E5D6] bg-[#F7F7ED] p-4 shadow-sm">
          <BellRing className="text-[#B02A37]" size={20} />

          <div>
            <p className="text-xs uppercase tracking-wide text-[#7C8798]">
              Relances à effectuer
            </p>

            <p className="text-2xl font-bold text-[#142D56]">
              {followUpClients.length}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 rounded-md border border-[#E9E5D6] bg-[#F7F7ED] p-4 shadow-sm">
          <CalendarClock className="text-[#2E8B3E]" size={20} />

          <div>
            <p className="text-xs uppercase tracking-wide text-[#7C8798]">
              Relances planifiées
            </p>

            <p className="text-2xl font-bold text-[#142D56]">
              {relanceTasks.length}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 rounded-md border border-[#E9E5D6] bg-[#F7F7ED] p-4 shadow-sm">
          <ListChecks className="text-[#142D56]" size={20} />

          <div>
            <p className="text-xs uppercase tracking-wide text-[#7C8798]">
              Interactions enregistrées
            </p>

            <p className="text-2xl font-bold text-[#142D56]">
              {visits.length}
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-2">
        {/* Follow-up tasks */}

        <section className="rounded-md border border-[#E9E5D6] bg-[#F7F7ED] shadow-sm">
          <div className="flex items-center justify-between border-b border-[#E8E4D4] px-4 py-3">
            <h2 className="text-lg font-bold text-[#142D56]">
              Relances à effectuer
            </h2>

            <span className="text-xs text-[#8792A5]">
              {followUpClients.length} client(s)
            </span>
          </div>

          {clients.length === 0 ? (
            <p className="px-4 py-8 text-center text-sm text-[#687995]">
              Aucun client enregistré. Créez un client depuis la page
              « Clients et demandes ».
            </p>
          ) : followUpClients.length === 0 ? (
            <p className="px-4 py-8 text-center text-sm text-[#687995]">
              Aucun client n&apos;est actuellement à relancer.
            </p>
          ) : (
            <div className="divide-y divide-[#ECE9DD]">
              {followUpClients.map((client) => (
                <div
                  key={client.id}
                  className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-[#142D56]">
                      {client.name}
                    </p>

                    <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-[#687995]">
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
                      <p className="mt-1 truncate text-xs text-[#8993A3]">
                        {client.notes}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      value={client.followUpStatus}
                      disabled={updatingFollowUpId === client.id}
                      onChange={(event) =>
                        void changeFollowUp(
                          client,
                          event.target.value as FollowUpStatus,
                        )
                      }
                      aria-label={`Statut de suivi de ${client.name}`}
                      className={`rounded-full border-0 px-2 py-1 text-xs font-semibold disabled:opacity-50 ${followUpClass(
                        client.followUpStatus,
                      )}`}
                    >
                      {FOLLOW_UP_OPTIONS.map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </select>

                    <button
                      type="button"
                      onClick={() => openPlanRelance(client.id)}
                      className="flex items-center gap-1 rounded-md bg-[#B58A3D] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#9D7430]"
                    >
                      <CalendarClock size={13} />
                      Planifier
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Planned follow-ups */}

        <section className="rounded-md border border-[#E9E5D6] bg-[#F7F7ED] shadow-sm">
          <div className="flex items-center justify-between border-b border-[#E8E4D4] px-4 py-3">
            <h2 className="text-lg font-bold text-[#142D56]">
              Relances planifiées
            </h2>

            <span className="text-xs text-[#8792A5]">
              {relanceTasks.length} relance(s)
            </span>
          </div>

          {relanceTasks.length === 0 ? (
            <p className="px-4 py-8 text-center text-sm text-[#687995]">
              Aucune relance planifiée. Utilisez « Planifier une
              relance » pour créer une tâche.
            </p>
          ) : (
            <div className="divide-y divide-[#ECE9DD]">
              {relanceTasks.map((visit) => {
                const actions = nextVisitStatusActions(visit);
                const client = clientsById.get(visit.clientId);

                return (
                  <div key={visit.id} className="px-4 py-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-[#142D56]">
                          {visit.clientName}
                        </p>

                        <p className="mt-1 text-xs text-[#687995]">
                          {formatDateLabel(visit.scheduledDate)} ·{" "}
                          {visit.scheduledTime} ·{" "}
                          {visit.durationMinutes} min
                          {visit.propertyReference
                            ? ` · ${visit.propertyReference}`
                            : ""}
                        </p>

                        {client && (
                          <p className="mt-1 text-xs text-[#8993A3]">
                            {client.phone}
                          </p>
                        )}

                        {visit.notes && (
                          <p className="mt-1 text-xs text-[#8993A3]">
                            {visit.notes}
                          </p>
                        )}
                      </div>

                      <span
                        className={`shrink-0 rounded-full px-2 py-1 text-xs font-semibold ${statusClass(
                          visit.status,
                        )}`}
                      >
                        {visit.status}
                      </span>
                    </div>

                    {actions.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-2">
                        {actions.map((status) => (
                          <button
                            key={status}
                            type="button"
                            disabled={updatingVisitId === visit.id}
                            onClick={() =>
                              void changeVisitStatus(visit, status)
                            }
                            className="rounded-md border border-[#D9D3BD] bg-white px-3 py-1 text-xs font-semibold text-[#142D56] hover:bg-[#F0EFDF] disabled:opacity-50"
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

      {/* Interactions log */}

      <section className="mt-4 overflow-x-auto rounded-md border border-[#E9E5D6] bg-[#F7F7ED] shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E8E4D4] px-4 py-3">
          <h2 className="text-lg font-bold text-[#142D56]">
            Journal des interactions
          </h2>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search
                className="absolute left-3 top-1/2 -translate-y-1/2 text-[#8792A5]"
                size={14}
              />

              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Client, bien, note..."
                className="w-48 rounded-md border border-[#DEDCCF] bg-white py-1.5 pl-8 pr-3 text-sm outline-none focus:border-[#B58A3D]"
              />
            </div>

            <select
              value={typeFilter}
              onChange={(event) =>
                setTypeFilter(
                  event.target.value as InteractionTypeFilter,
                )
              }
              aria-label="Filtrer par type d'interaction"
              className="rounded-md border border-[#DEDCCF] bg-white px-2 py-1.5 text-sm text-[#53627A] outline-none focus:border-[#B58A3D]"
            >
              <option value="Tous">Tous les types</option>

              {VISIT_TYPE_OPTIONS.map((type) => (
                <option key={type} value={type}>
                  {type}
                </option>
              ))}
            </select>

            <span className="text-xs text-[#8792A5]">
              {interactions.length} interaction(s)
            </span>
          </div>
        </div>

        <table className="w-full min-w-[760px] border-collapse text-sm">
          <thead>
            <tr className="text-left text-xs uppercase tracking-wide text-[#7C8798]">
              <th className="px-4 py-2 font-semibold">Date</th>
              <th className="px-2 py-2 font-semibold">Heure</th>
              <th className="px-2 py-2 font-semibold">Client</th>
              <th className="px-2 py-2 font-semibold">Type</th>
              <th className="px-2 py-2 font-semibold">Bien</th>
              <th className="px-2 py-2 font-semibold">Statut</th>
              <th className="px-4 py-2 font-semibold">Notes</th>
            </tr>
          </thead>

          <tbody>
            {interactions.length === 0 && (
              <tr>
                <td
                  colSpan={7}
                  className="px-4 py-8 text-center text-[#687995]"
                >
                  {visits.length === 0
                    ? "Aucune interaction enregistrée."
                    : "Aucune interaction ne correspond aux filtres."}
                </td>
              </tr>
            )}

            {interactions.map((visit) => (
              <tr
                key={visit.id}
                className="border-t border-[#ECE9DD]"
              >
                <td className="px-4 py-3 text-[#53627A]">
                  {formatDateLabel(visit.scheduledDate)}
                </td>

                <td className="px-2 py-3 text-[#53627A]">
                  {visit.scheduledTime}
                </td>

                <td className="px-2 py-3 font-semibold text-[#142D56]">
                  {visit.clientName}
                </td>

                <td className="px-2 py-3 text-[#53627A]">
                  {visit.visitType}
                </td>

                <td className="px-2 py-3 text-[#53627A]">
                  {visit.propertyReference ?? "—"}
                </td>

                <td className="px-2 py-3">
                  <span
                    className={`rounded-full px-2 py-1 text-xs font-semibold ${statusClass(
                      visit.status,
                    )}`}
                  >
                    {visit.status}
                  </span>
                </td>

                <td className="max-w-[220px] truncate px-4 py-3 text-[#53627A]">
                  {visit.notes || "—"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      {/* Plan a relance modal */}

      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          onClick={() => setModalOpen(false)}
        >
          <form
            role="dialog"
            aria-modal="true"
            aria-label="Planifier une relance"
            onClick={(event) => event.stopPropagation()}
            onSubmit={saveRelance}
            className="max-h-[92vh] w-full max-w-[560px] overflow-y-auto rounded-xl bg-white p-5 shadow-xl"
          >
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-bold text-[#142D56]">
                Planifier une relance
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

            <p className="mb-4 rounded-md bg-[#F7F7ED] px-3 py-2 text-xs text-[#53627A]">
              La relance est enregistrée comme une visite de type
              « Relance », initialement « À confirmer ».
            </p>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <label className="text-sm font-medium text-[#53627A] sm:col-span-2">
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
                {saving ? "Enregistrement..." : "Planifier"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
