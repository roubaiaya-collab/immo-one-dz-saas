"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

import {
  Eye,
  Home,
  Mail,
  MapPin,
  Phone,
  Save,
  Search,
  SlidersHorizontal,
  UserRound,
  Users,
  Wallet,
  X,
} from "lucide-react";

import type {
  ActiveDemand,
  Client,
  ClientType,
  ClientsData,
  FollowUpStatus,
} from "@/app/manager/clients/types";
import { updateAgentClient } from "@/lib/api/agent-clients";
import {
  apiErrorMessage,
  apiFieldErrors,
} from "@/lib/api/bff-client";
import { getClientsData } from "@/lib/api/clients";
import { FOLLOW_UP_OPTIONS } from "@/lib/api/manager-adapters";

type FilterType = "Tous" | ClientType;

const TYPE_LABELS: Record<ClientType, string> = {
  acheteur: "Acheteur",
  locataire: "Locataire",
  propriétaire: "Propriétaire",
};

const statusStyles: Record<FollowUpStatus, string> = {
  Nouveau: "bg-blue-50 text-blue-700",
  "En cours": "bg-amber-50 text-amber-700",
  "À relancer": "bg-red-50 text-red-600",
  Converti: "bg-green-50 text-green-700",
};

function money(value: number, transactionCode: "sale" | "rent") {
  return transactionCode === "rent"
    ? `${value.toLocaleString("fr-FR")} DA/mois`
    : `${value.toLocaleString("fr-FR")} DA`;
}

function fieldError(
  errors: Record<string, string[]>,
  field: string,
): string | undefined {
  return errors[field]?.[0];
}

function typeClass(type: ClientType): string {
  switch (type) {
    case "acheteur":
      return "bg-blue-50 text-blue-700";
    case "locataire":
      return "bg-emerald-50 text-emerald-700";
    case "propriétaire":
      return "bg-purple-50 text-purple-700";
  }
}

export default function AgentClientsPage() {
  const [data, setData] = useState<ClientsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [search, setSearch] = useState("");
  const [activeFilter, setActiveFilter] =
    useState<FilterType>("Tous");

  const [selectedClient, setSelectedClient] =
    useState<Client | null>(null);
  const [followUpStatus, setFollowUpStatus] =
    useState<FollowUpStatus>("Nouveau");
  const [notes, setNotes] = useState("");
  const [formErrors, setFormErrors] = useState<
    Record<string, string[]>
  >({});
  const [saving, setSaving] = useState(false);

  const loadClients = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const clientsData = await getClientsData();
      setData(clientsData);
    } catch (loadError) {
      setError(
        apiErrorMessage(
          loadError,
          "Impossible de charger les clients.",
        ),
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadClients();
  }, [loadClients]);

  useEffect(() => {
    if (!notice) return;

    const timer = setTimeout(() => setNotice(""), 3500);
    return () => clearTimeout(timer);
  }, [notice]);

  const clients = useMemo(() => data?.clients ?? [], [data]);
  const demands = useMemo(() => data?.demands ?? [], [data]);

  const filteredClients = useMemo(() => {
    const query = search.trim().toLowerCase();

    return clients.filter((client) => {
      const haystack = [
        client.name,
        client.email,
        client.phone,
        client.typeLabel,
        client.followUpStatus,
      ]
        .join(" ")
        .toLowerCase();

      const matchesSearch = haystack.includes(query);
      const matchesFilter =
        activeFilter === "Tous" || client.type === activeFilter;

      return matchesSearch && matchesFilter;
    });
  }, [activeFilter, clients, search]);

  const profilesByClient = useMemo(() => {
    const map = new Map<string, ActiveDemand[]>();

    for (const demand of demands) {
      const current = map.get(demand.clientId) ?? [];
      current.push(demand);
      map.set(demand.clientId, current);
    }

    return map;
  }, [demands]);

  const selectedProfiles = selectedClient
    ? (profilesByClient.get(selectedClient.id) ?? [])
    : [];

  function openClient(client: Client) {
    setSelectedClient(client);
    setFollowUpStatus(client.followUpStatus);
    setNotes(client.notes);
    setFormErrors({});
    setError("");
  }

  async function saveFollowUp(
    event: React.FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault();

    if (!selectedClient) return;

    setSaving(true);
    setError("");
    setFormErrors({});

    try {
      const updated = await updateAgentClient(
        selectedClient.id,
        followUpStatus,
        notes,
      );

      setData((current) =>
        current
          ? {
              ...current,
              clients: current.clients.map((client) =>
                client.id === updated.id ? updated : client,
              ),
            }
          : current,
      );

      setSelectedClient(updated);
      setNotice("Le suivi du client a été mis à jour.");
    } catch (saveError) {
      setError(
        apiErrorMessage(
          saveError,
          "Impossible de mettre à jour le suivi du client.",
        ),
      );
      setFormErrors(apiFieldErrors(saveError));
    } finally {
      setSaving(false);
    }
  }

  const totalBuyers = clients.filter(
    (client) => client.type === "acheteur",
  ).length;

  const totalTenants = clients.filter(
    (client) => client.type === "locataire",
  ).length;

  const totalOwners = clients.filter(
    (client) => client.type === "propriétaire",
  ).length;

  return (
    <div className="min-h-screen bg-[#F7F7ED] p-5 md:p-8">
      {/* Header */}

      <div className="mb-8 flex flex-col justify-between gap-4 md:flex-row md:items-center">
        <div>
          <p className="mb-2 text-sm font-medium text-[#B58A3D]">
            Espace Agent / Mes clients
          </p>

          <h1 className="text-3xl font-bold text-[#142D56]">
            Mes clients
          </h1>

          <p className="mt-2 text-sm text-gray-500">
            Consultez les fiches clients et mettez à jour leur suivi.
          </p>
        </div>

        <span className="w-fit rounded-full border border-[#D8D2C0] bg-white px-4 py-2 text-xs font-semibold text-[#687995]">
          Suivi autorisé
        </span>
      </div>

      {notice && (
        <div
          role="status"
          className="mb-5 rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-700"
        >
          {notice}
        </div>
      )}

      {error && !selectedClient && (
        <div
          role="alert"
          className="mb-5 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          <span>{error}</span>

          <button
            type="button"
            onClick={() => void loadClients()}
            className="rounded-lg border border-red-300 px-3 py-1.5 text-xs font-semibold hover:bg-red-100"
          >
            Réessayer
          </button>
        </div>
      )}

      {/* Statistics */}

      <div className="mb-7 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-500">Total clients</p>
              <h2 className="mt-2 text-3xl font-bold text-[#142D56]">
                {clients.length}
              </h2>
            </div>

            <div className="rounded-xl bg-blue-50 p-3 text-[#142D56]">
              <Users size={23} />
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-500">Acheteurs</p>
              <h2 className="mt-2 text-3xl font-bold text-[#142D56]">
                {totalBuyers}
              </h2>
            </div>

            <div className="rounded-xl bg-green-50 p-3 text-green-600">
              <UserRound size={23} />
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-500">Locataires</p>
              <h2 className="mt-2 text-3xl font-bold text-[#142D56]">
                {totalTenants}
              </h2>
            </div>

            <div className="rounded-xl bg-emerald-50 p-3 text-emerald-600">
              <Home size={23} />
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-500">Propriétaires</p>
              <h2 className="mt-2 text-3xl font-bold text-[#142D56]">
                {totalOwners}
              </h2>
            </div>

            <div className="rounded-xl bg-amber-50 p-3 text-[#B58A3D]">
              <Users size={23} />
            </div>
          </div>
        </div>
      </div>

      {/* Search and filters */}

      <div className="mb-6 rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative w-full lg:max-w-md">
            <Search
              size={19}
              className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400"
            />

            <input
              type="text"
              placeholder="Rechercher un client..."
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              className="w-full rounded-xl border border-gray-200 bg-[#FAFAF7] py-3 pl-11 pr-4 text-sm outline-none transition focus:border-[#B58A3D]"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <SlidersHorizontal
              size={18}
              className="mr-1 text-gray-400"
            />

            {(
              [
                "Tous",
                "acheteur",
                "locataire",
                "propriétaire",
              ] as FilterType[]
            ).map((filter) => (
              <button
                key={filter}
                type="button"
                onClick={() => setActiveFilter(filter)}
                className={`rounded-xl px-4 py-2.5 text-sm font-medium transition ${
                  activeFilter === filter
                    ? "bg-[#142D56] text-white"
                    : "border border-gray-200 bg-white text-gray-600 hover:border-[#B58A3D]"
                }`}
              >
                {filter === "Tous" ? "Tous" : TYPE_LABELS[filter]}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Clients list */}

      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-lg font-bold text-[#142D56]">
          Liste des clients
        </h2>

        <span className="text-sm text-gray-500">
          {filteredClients.length} résultat(s)
        </span>
      </div>

      {loading ? (
        <div className="rounded-2xl bg-white p-10 text-center text-gray-500">
          Chargement des clients...
        </div>
      ) : !data ? (
        <div className="rounded-2xl border border-red-200 bg-red-50 p-10 text-center text-red-700">
          {error || "Aucune donnée disponible."}
        </div>
      ) : filteredClients.length === 0 ? (
        <div className="rounded-2xl border border-gray-100 bg-white p-12 text-center">
          <Users
            className="mx-auto mb-3 text-gray-300"
            size={40}
          />
          <p className="font-semibold text-[#142D56]">
            Aucun client trouvé
          </p>
          <p className="mt-1 text-sm text-gray-500">
            Essayez de modifier votre recherche ou vos filtres.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
          {filteredClients.map((client) => {
            const profiles = profilesByClient.get(client.id) ?? [];
            const mainProfile = profiles[0];

            return (
              <div
                key={client.id}
                className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm transition hover:-translate-y-1 hover:shadow-md"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#F1E8D7] text-lg font-bold text-[#142D56]">
                      {client.name.charAt(0).toUpperCase()}
                    </div>

                    <div className="min-w-0">
                      <h3 className="truncate font-bold text-[#142D56]">
                        {client.name}
                      </h3>

                      <p className="mt-1 truncate text-xs text-gray-500">
                        Agent : {client.agent}
                      </p>
                    </div>
                  </div>

                  <span
                    className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold ${statusStyles[client.followUpStatus]}`}
                  >
                    {client.followUpStatus}
                  </span>
                </div>

                <div className="my-5 grid grid-cols-1 gap-3 border-y border-gray-100 py-4 sm:grid-cols-2">
                  <div className="flex items-center gap-2 text-sm text-gray-600">
                    <Phone size={16} className="text-[#B58A3D]" />
                    {client.phone}
                  </div>

                  <div className="flex items-center gap-2 text-sm text-gray-600">
                    <Mail size={16} className="text-[#B58A3D]" />
                    <span className="truncate">{client.email}</span>
                  </div>

                  <div className="flex items-center gap-2 text-sm text-gray-600">
                    <MapPin size={16} className="text-[#B58A3D]" />
                    {mainProfile?.city || "Non précisée"}
                  </div>

                  <div className="flex items-center gap-2 text-sm text-gray-600">
                    <Wallet size={16} className="text-[#B58A3D]" />
                    {mainProfile
                      ? money(
                          mainProfile.budget,
                          mainProfile.transactionCode,
                        )
                      : "Aucun profil"}
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${typeClass(client.type)}`}
                  >
                    {client.typeLabel}
                  </span>

                  <button
                    type="button"
                    onClick={() => openClient(client)}
                    className="flex items-center gap-2 rounded-lg border border-[#142D56] px-3 py-2 text-xs font-semibold text-[#142D56] transition hover:bg-[#142D56] hover:text-white"
                  >
                    <Eye size={15} />
                    Voir le dossier
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Client details modal */}

      {selectedClient && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-[#142D56]/50 p-4 backdrop-blur-sm">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl md:p-8">
            <div className="mb-7 flex items-center justify-between">
              <div>
                <h2 className="text-2xl font-bold text-[#142D56]">
                  Dossier client
                </h2>

                <p className="mt-1 text-sm text-gray-500">
                  Informations détaillées du client
                </p>
              </div>

              <button
                type="button"
                onClick={() => setSelectedClient(null)}
                aria-label="Fermer"
                className="rounded-lg p-2 text-gray-500 transition hover:bg-gray-100 hover:text-[#142D56]"
              >
                <X size={22} />
              </button>
            </div>

            <div className="mb-7 flex items-center gap-4 rounded-2xl bg-[#F7F7ED] p-5">
              <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-[#EDE2CC] text-2xl font-bold text-[#142D56]">
                {selectedClient.name.charAt(0).toUpperCase()}
              </div>

              <div className="min-w-0">
                <h3 className="truncate text-xl font-bold text-[#142D56]">
                  {selectedClient.name}
                </h3>

                <p className="mt-1 text-sm font-medium text-gray-600">
                  {selectedClient.typeLabel}
                </p>
              </div>
            </div>

            <div className="mb-7 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="rounded-xl border border-gray-200 p-4">
                <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-gray-500">
                  Adresse email
                </p>
                <p className="break-all text-sm font-semibold text-[#142D56]">
                  {selectedClient.email}
                </p>
              </div>

              <div className="rounded-xl border border-gray-200 p-4">
                <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-gray-500">
                  Téléphone
                </p>
                <p className="text-sm font-semibold text-[#142D56]">
                  {selectedClient.phone}
                </p>
              </div>

              <div className="rounded-xl border border-gray-200 p-4">
                <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-gray-500">
                  Statut commercial
                </p>
                <p className="text-sm font-semibold text-[#142D56]">
                  {selectedClient.status}
                </p>
              </div>

              <div className="rounded-xl border border-gray-200 p-4">
                <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-gray-500">
                  Agent référent
                </p>
                <p className="text-sm font-semibold text-[#142D56]">
                  {selectedClient.agent}
                </p>
              </div>
            </div>

            {error && (
              <div
                role="alert"
                className="mb-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
              >
                {error}
              </div>
            )}

            <form onSubmit={saveFollowUp} className="mb-7">
              <h4 className="mb-4 text-lg font-bold text-[#142D56]">
                Suivi du client
              </h4>

              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                <label className="text-sm font-semibold text-[#53627A]">
                  Statut de suivi

                  <select
                    value={followUpStatus}
                    onChange={(event) =>
                      setFollowUpStatus(
                        event.target.value as FollowUpStatus,
                      )
                    }
                    className="mt-2 w-full rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm text-[#142D56] outline-none transition focus:border-[#B58A3D]"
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

                  {fieldError(formErrors, "follow_up_status") && (
                    <span className="mt-1 block text-xs text-red-600">
                      {fieldError(formErrors, "follow_up_status")}
                    </span>
                  )}
                </label>

                <div className="hidden sm:block" />

                <label className="text-sm font-semibold text-[#53627A] sm:col-span-2">
                  Notes

                  <textarea
                    rows={3}
                    value={notes}
                    onChange={(event) => setNotes(event.target.value)}
                    placeholder="Compte rendu, rappel, information utile..."
                    className="mt-2 w-full rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm text-[#142D56] outline-none transition focus:border-[#B58A3D]"
                  />

                  {fieldError(formErrors, "notes") && (
                    <span className="mt-1 block text-xs text-red-600">
                      {fieldError(formErrors, "notes")}
                    </span>
                  )}
                </label>
              </div>

              <div className="mt-4 flex justify-end">
                <button
                  type="submit"
                  disabled={saving}
                  className="flex items-center gap-2 rounded-xl bg-[#142D56] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#1d3c70] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <Save size={16} />
                  {saving ? "Enregistrement..." : "Enregistrer le suivi"}
                </button>
              </div>
            </form>

            <div className="rounded-2xl border border-gray-200">
              <div className="flex items-center justify-between border-b border-gray-200 px-4 py-3">
                <h4 className="text-sm font-bold text-[#142D56]">
                  Profils de recherche
                </h4>

                <span className="text-xs text-gray-500">
                  {selectedProfiles.length} profil(s)
                </span>
              </div>

              {selectedProfiles.length === 0 ? (
                <p className="px-4 py-5 text-sm text-gray-500">
                  Aucun profil de recherche pour ce client.
                </p>
              ) : (
                <div className="divide-y divide-gray-100">
                  {selectedProfiles.map((profile) => (
                    <div key={profile.id} className="px-4 py-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="font-semibold text-[#142D56]">
                          {profile.transaction} ·{" "}
                          {profile.propertyTypeLabel}
                        </p>

                        <span className="text-xs text-gray-500">
                          {profile.city}
                        </span>
                      </div>

                      <p className="mt-1 text-sm text-gray-600">
                        Budget :{" "}
                        {money(
                          profile.budget,
                          profile.transactionCode,
                        )}
                        {profile.surface > 0
                          ? ` · ${profile.surface} m² min.`
                          : ""}
                        {profile.rooms > 0
                          ? ` · ${profile.rooms} pièce(s) min.`
                          : ""}
                      </p>

                      {profile.notes && (
                        <p className="mt-1 text-xs text-gray-500">
                          {profile.notes}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => setSelectedClient(null)}
              className="mt-7 w-full rounded-xl border border-gray-200 py-3.5 text-sm font-bold text-[#142D56] transition hover:bg-gray-50"
            >
              Fermer
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
