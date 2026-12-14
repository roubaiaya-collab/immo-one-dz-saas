"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";

import {
  BedDouble,
  ChevronDown,
  Eye,
  Home,
  Mail,
  MapPin,
  Pencil,
  Phone,
  Plus,
  Ruler,
  Search,
  Trash2,
  UserRound,
  X,
} from "lucide-react";

import {
  apiErrorMessage,
  apiFieldErrors,
} from "@/lib/api/bff-client";
import {
  createClient,
  deleteClient,
  getAvailableProperties,
  getClientsData,
  updateClient,
  updateClientStatus,
} from "@/lib/api/clients";
import {
  CLIENT_STATUS_OPTIONS,
  CLIENT_TYPE_OPTIONS,
  FOLLOW_UP_OPTIONS,
  PROPERTY_TYPE_OPTIONS,
  TRANSACTION_OPTIONS,
} from "@/lib/api/manager-adapters";
import {
  createSearchProfile,
  deleteSearchProfile,
  updateSearchProfile,
} from "@/lib/api/search-profiles";

import type {
  ActiveDemand,
  AvailableProperty,
  Client,
  ClientForm,
  ClientStatus,
  ClientsData,
  DemandForm,
  FollowUpStatus,
} from "./types";

/* ---------- Initial forms ---------- */

const EMPTY_CLIENT: ClientForm = {
  name: "",
  email: "",
  phone: "",
  type: "acheteur",
  status: "En attente",
  followUpStatus: "Nouveau",
  notes: "",
};

const EMPTY_DEMAND: DemandForm = {
  transactionCode: "sale",
  propertyType: "apartment",
  city: "",
  budget: "",
  surface: "",
  rooms: "",
  notes: "",
};

/* ---------- Helpers ---------- */

function statusClass(status: ClientStatus) {
  switch (status) {
    case "En négociation":
      return "bg-[#FBE8B8] text-[#D18B16]";

    case "En attente":
      return "bg-[#DADCE0] text-[#626A75]";

    case "Satisfait":
      return "bg-[#CDEFD0] text-[#2E9E4D]";
  }
}

function followUpClass(status: FollowUpStatus) {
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

function money(
  value: number,
  transaction: "sale" | "rent",
) {
  return transaction === "rent"
    ? `${value.toLocaleString("fr-FR")} DA/mois`
    : `${value.toLocaleString("fr-FR")} DA`;
}

function fieldError(
  errors: Record<string, string[]>,
  field: string,
): string | undefined {
  return errors[field]?.[0];
}

/* ---------- Matching ---------- */

function getMatches(
  demand: ActiveDemand,
  properties: AvailableProperty[],
) {
  return properties.filter((property) => {
    if (property.status !== "Disponible") return false;

    const sameTransaction =
      property.transactionCode === demand.transactionCode;

    const sameType =
      property.propertyType === demand.propertyType;

    const sameCity =
      property.city.toLowerCase() === demand.city.toLowerCase();

    const withinBudget = property.price <= demand.budget;

    const surfaceClose =
      demand.surface <= 0 ||
      property.surface >= demand.surface * 0.8;

    const roomsClose =
      demand.rooms <= 0 || property.rooms >= demand.rooms;

    return (
      sameTransaction &&
      sameType &&
      sameCity &&
      withinBudget &&
      surfaceClose &&
      roomsClose
    );
  });
}

/* ---------- Modal ---------- */

function Modal({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-xl bg-white p-6 shadow-xl">
        <div className="mb-5 flex items-center justify-between">
          <h3 className="text-lg font-bold text-[#142D56]">
            {title}
          </h3>

          <button
            onClick={onClose}
            className="rounded-full p-1 text-gray-500 hover:bg-gray-100"
            aria-label="Fermer"
            type="button"
          >
            <X size={20} />
          </button>
        </div>

        {children}
      </div>
    </div>
  );
}

/* ---------- Main page ---------- */

export default function ClientsPage() {
  const [data, setData] = useState<ClientsData | null>(null);
  const [properties, setProperties] = useState<AvailableProperty[]>([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [search, setSearch] = useState("");

  const [selectedClientId, setSelectedClientId] = useState<
    string | null
  >(null);
  const [activeStatusId, setActiveStatusId] = useState<
    string | null
  >(null);
  const [updatingStatusId, setUpdatingStatusId] = useState<
    string | null
  >(null);

  const [modal, setModal] = useState<
    "client" | "demand" | null
  >(null);

  const [editingClient, setEditingClient] = useState<Client | null>(
    null,
  );
  const [editingDemand, setEditingDemand] =
    useState<ActiveDemand | null>(null);

  const [clientForm, setClientForm] =
    useState<ClientForm>(EMPTY_CLIENT);
  const [demandForm, setDemandForm] =
    useState<DemandForm>(EMPTY_DEMAND);

  const [formErrors, setFormErrors] = useState<
    Record<string, string[]>
  >({});
  const [saving, setSaving] = useState(false);

  const [matchesDemand, setMatchesDemand] =
    useState<ActiveDemand | null>(null);

  /* ---------- Load data ---------- */

  const loadData = useCallback(async (showLoading = true) => {
    if (showLoading) setLoading(true);

    try {
      const [clientsData, availableProperties] = await Promise.all([
        getClientsData(),
        getAvailableProperties(),
      ]);

      setData(clientsData);
      setProperties(availableProperties);
      setError("");

      setSelectedClientId((current) => {
        if (
          current &&
          clientsData.clients.some((client) => client.id === current)
        ) {
          return current;
        }

        return clientsData.clients[0]?.id ?? null;
      });
    } catch (loadError) {
      setError(
        apiErrorMessage(
          loadError,
          "Impossible de charger les données.",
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

  /* ---------- Search ---------- */

  const filteredClients = useMemo(() => {
    if (!data) return [];

    const query = search.toLowerCase().trim();

    return data.clients.filter((client) => {
      const haystack = [
        client.name,
        client.phone,
        client.email,
        client.agent,
        client.typeLabel,
        client.followUpStatus,
      ]
        .join(" ")
        .toLowerCase();

      return haystack.includes(query);
    });
  }, [data, search]);

  /* ---------- Selection ---------- */

  const selectedClient =
    data?.clients.find(
      (client) => client.id === selectedClientId,
    ) ?? null;

  const selectedDemands =
    data?.demands.filter(
      (demand) => demand.clientId === selectedClientId,
    ) ?? [];

  /* ---------- Change commercial status ---------- */

  async function changeStatus(
    clientId: string,
    status: ClientStatus,
  ) {
    try {
      setUpdatingStatusId(clientId);
      setError("");

      const updated = await updateClientStatus(clientId, status);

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

      setActiveStatusId(null);
      setNotice("Le statut du client a été mis à jour.");
    } catch (statusError) {
      setError(
        apiErrorMessage(
          statusError,
          "Impossible de modifier le statut du client.",
        ),
      );
    } finally {
      setUpdatingStatusId(null);
    }
  }

  /* ---------- Client CRUD ---------- */

  function openNewClient() {
    setEditingClient(null);
    setClientForm(EMPTY_CLIENT);
    setFormErrors({});
    setError("");
    setModal("client");
  }

  function openEditClient(client: Client) {
    setEditingClient(client);
    setClientForm({
      name: client.name,
      email: client.email,
      phone: client.phone,
      type: client.type,
      status: client.status,
      followUpStatus: client.followUpStatus,
      notes: client.notes,
    });
    setFormErrors({});
    setError("");
    setModal("client");
  }

  async function saveClient(
    event: React.FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault();
    setError("");
    setFormErrors({});

    if (
      !clientForm.name.trim() ||
      !clientForm.email.trim() ||
      !clientForm.phone.trim()
    ) {
      setFormErrors({
        name: ["Le nom complet est obligatoire."],
        email: ["L'adresse e-mail est obligatoire."],
        phone: ["Le téléphone est obligatoire."],
      });
      return;
    }

    const isEdit = editingClient !== null;

    try {
      setSaving(true);

      const saved = editingClient
        ? await updateClient(editingClient.id, clientForm)
        : await createClient(clientForm);

      setModal(null);
      setEditingClient(null);
      setNotice(
        isEdit
          ? "Le client a été modifié avec succès."
          : "Le client a été ajouté avec succès.",
      );

      await loadData(false);
      setSelectedClientId(saved.id);
    } catch (saveError) {
      setError(
        apiErrorMessage(
          saveError,
          "Impossible d'enregistrer le client.",
        ),
      );
      setFormErrors(apiFieldErrors(saveError));
    } finally {
      setSaving(false);
    }
  }

  async function removeClient(client: Client) {
    const confirmed = window.confirm(
      `Supprimer le client ${client.name} ainsi que ses profils de recherche et ses visites ?`,
    );

    if (!confirmed) return;

    try {
      setError("");
      await deleteClient(client.id);
      setNotice("Le client a été supprimé avec succès.");
      await loadData(false);
    } catch (deleteError) {
      setError(
        apiErrorMessage(
          deleteError,
          "Impossible de supprimer le client.",
        ),
      );
    }
  }

  /* ---------- Search profile CRUD ---------- */

  function openNewDemand() {
    if (!selectedClient) return;

    setEditingDemand(null);
    setDemandForm(EMPTY_DEMAND);
    setFormErrors({});
    setError("");
    setModal("demand");
  }

  function openEditDemand(demand: ActiveDemand) {
    setEditingDemand(demand);
    setDemandForm({
      transactionCode: demand.transactionCode,
      propertyType: demand.propertyType,
      city: demand.city,
      budget: String(demand.budget),
      surface:
        demand.surface > 0 ? String(demand.surface) : "",
      rooms: demand.rooms > 0 ? String(demand.rooms) : "",
      notes: demand.notes,
    });
    setFormErrors({});
    setError("");
    setModal("demand");
  }

  async function saveDemand(
    event: React.FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault();
    setError("");
    setFormErrors({});

    if (!editingDemand && !selectedClient) {
      setError("Sélectionnez un client avant de créer un profil.");
      return;
    }

    const budget = Number(demandForm.budget);

    if (!demandForm.city.trim()) {
      setFormErrors({ city: ["La ville est obligatoire."] });
      return;
    }
    if (!Number.isFinite(budget) || budget <= 0) {
      setFormErrors({
        budget: ["Le budget doit être supérieur à 0."],
      });
      return;
    }

    const isEdit = editingDemand !== null;

    try {
      setSaving(true);

      if (editingDemand) {
        await updateSearchProfile(editingDemand.id, demandForm);
      } else if (selectedClient) {
        await createSearchProfile(selectedClient.id, demandForm);
      }

      setModal(null);
      setEditingDemand(null);
      setNotice(
        isEdit
          ? "Le profil de recherche a été modifié avec succès."
          : "Le profil de recherche a été ajouté avec succès.",
      );
      await loadData(false);
    } catch (saveError) {
      setError(
        apiErrorMessage(
          saveError,
          "Impossible d'enregistrer le profil de recherche.",
        ),
      );
      setFormErrors(apiFieldErrors(saveError));
    } finally {
      setSaving(false);
    }
  }

  async function removeDemand(demand: ActiveDemand) {
    const confirmed = window.confirm(
      "Supprimer ce profil de recherche ?",
    );

    if (!confirmed) return;

    try {
      setError("");
      await deleteSearchProfile(demand.id);
      setNotice("Le profil de recherche a été supprimé.");
      await loadData(false);
    } catch (deleteError) {
      setError(
        apiErrorMessage(
          deleteError,
          "Impossible de supprimer le profil de recherche.",
        ),
      );
    }
  }

  /* ---------- Loading / fatal states ---------- */

  if (loading) {
    return (
      <div className="min-h-screen bg-[#FFFBE8] p-8 text-[#142D56]">
        Chargement des clients...
      </div>
    );
  }

  if (!data) {
    return (
      <div className="min-h-screen bg-[#FFFBE8] p-8 text-red-600">
        {error || "Aucune donnée disponible."}
      </div>
    );
  }

  /* ---------- Render ---------- */

  return (
    <div className="min-h-screen bg-[#FFFBE8] px-4 py-5 md:px-6">
      <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#142D56]">
            Clients et profils de recherche
          </h1>

          <p className="mt-1 text-sm text-[#687995]">
            Gérez vos fiches clients et leurs besoins immobiliers.
          </p>
        </div>

        <span className="rounded-full bg-[#142D56] px-4 py-2 text-xs font-semibold text-white">
          Manager
        </span>
      </div>

      {notice && (
        <div className="mb-4 rounded-lg border border-green-200 bg-green-50 px-4 py-2 text-sm text-green-700">
          {notice}
        </div>
      )}

      {error && (
        <div className="mb-4 flex items-center justify-between rounded-lg border border-red-200 bg-red-50 px-4 py-2 text-sm text-red-700">
          {error}

          <button
            type="button"
            onClick={() => setError("")}
            aria-label="Fermer le message"
          >
            <X size={16} />
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-[1.25fr_0.9fr]">
        {/* Clients table */}

        <section className="min-h-[480px] overflow-visible rounded-md border border-[#E8E4D4] bg-[#F7F7ED] shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E8E4D4] p-4">
            <h2 className="font-bold text-[#142D56]">
              Fiches clients
            </h2>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-[#8792A5]"
                  size={16}
                />

                <input
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Rechercher..."
                  className="w-44 rounded-md border border-[#DEDCCF] bg-white py-2 pl-9 pr-3 text-sm outline-none focus:border-[#B58A3D]"
                />
              </div>

              <button
                onClick={openNewClient}
                className="flex items-center gap-2 rounded-md bg-[#142D56] px-3 py-2 text-sm font-semibold text-white hover:bg-[#203D6B]"
              >
                <Plus size={16} />
                Ajouter
              </button>
            </div>
          </div>

          <div className="grid grid-cols-[1.4fr_1fr_0.8fr_1fr_0.8fr] gap-2 border-b border-[#E8E4D4] px-4 py-3 text-xs font-bold uppercase tracking-wide text-[#7C8798]">
            <span>Client</span>
            <span>Téléphone</span>
            <span>Agent</span>
            <span>Statut</span>
            <span>Suivi</span>
          </div>

          {filteredClients.length === 0 ? (
            <p className="p-8 text-center text-sm text-[#687995]">
              Aucun client trouvé.
            </p>
          ) : (
            filteredClients.map((client) => (
              <div
                key={client.id}
                onClick={() => setSelectedClientId(client.id)}
                className={`grid cursor-pointer grid-cols-[1.4fr_1fr_0.8fr_1fr_0.8fr] items-center gap-2 border-b border-[#ECE9DD] px-4 py-4 text-sm transition hover:bg-[#F0EFDF] ${
                  selectedClientId === client.id
                    ? "bg-[#EFEDDA]"
                    : ""
                }`}
              >
                <div className="min-w-0">
                  <p className="truncate font-semibold text-[#142D56]">
                    {client.name}
                  </p>

                  <span className="mt-1 inline-block rounded-full bg-[#E8E4D4] px-2 py-0.5 text-[10px] font-semibold text-[#8A713D]">
                    {client.typeLabel}
                  </span>

                  <p className="mt-1 truncate text-[11px] text-[#687995]">
                    {client.email}
                  </p>

                  <div className="mt-1 flex gap-2">
                    <button
                      onClick={(event) => {
                        event.stopPropagation();
                        openEditClient(client);
                      }}
                      className="text-[#8A713D] hover:text-[#142D56]"
                      title="Modifier"
                      type="button"
                    >
                      <Pencil size={14} />
                    </button>

                    <button
                      onClick={(event) => {
                        event.stopPropagation();
                        void removeClient(client);
                      }}
                      className="text-red-500 hover:text-red-700"
                      title="Supprimer"
                      type="button"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>

                <span className="truncate text-[#53627A]">
                  {client.phone}
                </span>

                <span className="truncate text-[#53627A]">
                  {client.agent}
                </span>

                <div
                  className="relative"
                  onClick={(event) => event.stopPropagation()}
                >
                  <button
                    onClick={() =>
                      setActiveStatusId(
                        activeStatusId === client.id
                          ? null
                          : client.id,
                      )
                    }
                    disabled={updatingStatusId === client.id}
                    className={`flex max-w-full items-center gap-1 rounded-full px-2.5 py-1.5 text-xs font-semibold disabled:opacity-60 ${statusClass(
                      client.status,
                    )}`}
                  >
                    <span className="truncate">
                      {client.status}
                    </span>

                    <ChevronDown size={13} />
                  </button>

                  {activeStatusId === client.id && (
                    <div className="absolute right-0 top-9 z-20 w-44 rounded-md border border-gray-200 bg-white p-1 shadow-lg">
                      {CLIENT_STATUS_OPTIONS.map((option) => (
                        <button
                          key={option.value}
                          onClick={() =>
                            void changeStatus(
                              client.id,
                              option.label,
                            )
                          }
                          className={`block w-full rounded px-3 py-2 text-left text-xs hover:bg-gray-100 ${
                            client.status === option.label
                              ? "font-bold text-[#142D56]"
                              : "text-gray-700"
                          }`}
                          type="button"
                        >
                          {option.label}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <span
                  className={`w-fit rounded-full px-2 py-1 text-[11px] font-semibold ${followUpClass(
                    client.followUpStatus,
                  )}`}
                >
                  {client.followUpStatus}
                </span>
              </div>
            ))
          )}

          <p className="px-4 py-3 text-xs text-[#8792A5]">
            {filteredClients.length} client(s)
          </p>
        </section>

        {/* Search profiles */}

        <section className="rounded-md border border-[#E8E4D4] bg-[#F7F7ED] p-4 shadow-sm">
          <div className="mb-4 flex items-center justify-between gap-2">
            <div>
              <h2 className="font-bold text-[#142D56]">
                Profils de recherche
              </h2>

              <p className="mt-1 text-xs text-[#8792A5]">
                Sélectionnez un client dans le tableau.
              </p>
            </div>

            <button
              onClick={openNewDemand}
              disabled={!selectedClient}
              className="flex shrink-0 items-center gap-1 rounded-md bg-[#B58A3D] px-3 py-2 text-xs font-semibold text-white hover:bg-[#9D7430] disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Plus size={15} />
              Ajouter
            </button>
          </div>

          {selectedClient ? (
            <>
              <div className="mb-4 rounded-lg bg-[#EFEDDA] p-3">
                <div className="flex items-center gap-2 font-semibold text-[#142D56]">
                  <UserRound size={16} />
                  {selectedClient.name}
                </div>

                <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-[#687995]">
                  <span className="flex items-center gap-1">
                    <Phone size={13} />
                    {selectedClient.phone}
                  </span>

                  <span className="flex items-center gap-1">
                    <Mail size={13} />
                    {selectedClient.email}
                  </span>
                </div>

                <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-[#687995]">
                  <span className="rounded-full bg-white px-2 py-0.5 font-semibold text-[#8A713D]">
                    {selectedClient.typeLabel}
                  </span>

                  <span
                    className={`rounded-full px-2 py-0.5 font-semibold ${followUpClass(
                      selectedClient.followUpStatus,
                    )}`}
                  >
                    {selectedClient.followUpStatus}
                  </span>
                </div>

                {selectedClient.notes && (
                  <p className="mt-2 text-xs text-[#53627A]">
                    {selectedClient.notes}
                  </p>
                )}
              </div>

              {selectedDemands.length === 0 ? (
                <p className="rounded-lg border border-dashed border-[#D9D3BD] p-6 text-center text-sm text-[#687995]">
                  Ce client n&apos;a pas encore de profil de
                  recherche.
                </p>
              ) : (
                selectedDemands.map((demand) => {
                  const matches = getMatches(demand, properties);

                  const availableForTransaction =
                    properties.filter(
                      (property) =>
                        property.status === "Disponible" &&
                        property.transactionCode ===
                          demand.transactionCode,
                    );

                  const percentage =
                    availableForTransaction.length > 0
                      ? Math.round(
                          (matches.length /
                            availableForTransaction.length) *
                            100,
                        )
                      : 0;

                  return (
                    <article
                      key={demand.id}
                      className="mb-3 rounded-lg border border-[#E5E0CF] bg-white p-4"
                    >
                      <div className="mb-3 flex items-start justify-between gap-2">
                        <div>
                          <span className="rounded-full bg-[#E8E4D4] px-2.5 py-1 text-xs font-semibold text-[#8A713D]">
                            {demand.transaction}
                          </span>

                          <h3 className="mt-2 font-bold text-[#142D56]">
                            {demand.propertyTypeLabel}
                          </h3>

                          <p className="mt-1 flex items-center gap-1 text-xs text-[#687995]">
                            <MapPin size={13} />
                            {demand.city}
                          </p>
                        </div>

                        <div className="flex gap-2">
                          <button
                            onClick={() => openEditDemand(demand)}
                            className="text-[#8A713D]"
                            title="Modifier"
                            type="button"
                          >
                            <Pencil size={15} />
                          </button>

                          <button
                            onClick={() => void removeDemand(demand)}
                            className="text-red-500"
                            title="Supprimer"
                            type="button"
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-3 text-xs text-[#53627A]">
                        <span className="flex items-center gap-1">
                          <Home size={13} />
                          Budget :{" "}
                          {money(
                            demand.budget,
                            demand.transactionCode,
                          )}
                        </span>

                        {demand.surface > 0 && (
                          <span className="flex items-center gap-1">
                            <Ruler size={13} />
                            {demand.surface} m² min.
                          </span>
                        )}

                        {demand.rooms > 0 && (
                          <span className="flex items-center gap-1">
                            <BedDouble size={13} />
                            {demand.rooms} pièce(s) min.
                          </span>
                        )}
                      </div>

                      {demand.notes && (
                        <p className="mt-3 text-xs text-[#687995]">
                          {demand.notes}
                        </p>
                      )}

                      <div className="mt-4 border-t border-[#EEEBDD] pt-3">
                        <div className="mb-2 flex items-center justify-between text-xs">
                          <span className="font-semibold text-[#142D56]">
                            Correspondance avec les biens
                            disponibles
                          </span>

                          <span className="font-bold text-[#2E8B57]">
                            {percentage}% · {matches.length} bien(s)
                          </span>
                        </div>

                        <div className="h-2 overflow-hidden rounded-full bg-[#E8E8DE]">
                          <div
                            className="h-full rounded-full bg-[#72B77A]"
                            style={{ width: `${percentage}%` }}
                          />
                        </div>

                        <button
                          onClick={() => setMatchesDemand(demand)}
                          className="mt-3 flex items-center gap-1 text-xs font-semibold text-[#8A713D] hover:underline"
                          type="button"
                        >
                          <Eye size={14} />
                          Voir les biens correspondants
                        </button>
                      </div>
                    </article>
                  );
                })
              )}
            </>
          ) : (
            <p className="rounded-lg border border-dashed border-[#D9D3BD] p-6 text-center text-sm text-[#687995]">
              Aucun client sélectionné.
            </p>
          )}
        </section>
      </div>

      {/* Client modal */}

      {modal === "client" && (
        <Modal
          title={
            editingClient
              ? "Modifier le client"
              : "Ajouter un client"
          }
          onClose={() => setModal(null)}
        >
          <form onSubmit={saveClient} className="space-y-4">
            <label className="block text-sm font-medium text-[#53627A]">
              Nom complet
              <input
                required
                value={clientForm.name}
                onChange={(event) =>
                  setClientForm({
                    ...clientForm,
                    name: event.target.value,
                  })
                }
                className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 outline-none focus:border-[#B58A3D]"
              />
              {fieldError(formErrors, "name") && (
                <span className="mt-1 block text-xs text-red-600">
                  {fieldError(formErrors, "name")}
                </span>
              )}
            </label>

            <label className="block text-sm font-medium text-[#53627A]">
              Adresse e-mail
              <input
                required
                type="email"
                value={clientForm.email}
                onChange={(event) =>
                  setClientForm({
                    ...clientForm,
                    email: event.target.value,
                  })
                }
                className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 outline-none focus:border-[#B58A3D]"
              />
              {fieldError(formErrors, "email") && (
                <span className="mt-1 block text-xs text-red-600">
                  {fieldError(formErrors, "email")}
                </span>
              )}
            </label>

            <label className="block text-sm font-medium text-[#53627A]">
              Téléphone
              <input
                required
                value={clientForm.phone}
                onChange={(event) =>
                  setClientForm({
                    ...clientForm,
                    phone: event.target.value,
                  })
                }
                className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 outline-none focus:border-[#B58A3D]"
              />
              {fieldError(formErrors, "phone") && (
                <span className="mt-1 block text-xs text-red-600">
                  {fieldError(formErrors, "phone")}
                </span>
              )}
            </label>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <label className="text-sm font-medium text-[#53627A]">
                Type
                <select
                  value={clientForm.type}
                  onChange={(event) =>
                    setClientForm({
                      ...clientForm,
                      type: event.target
                        .value as ClientForm["type"],
                    })
                  }
                  className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2"
                >
                  {CLIENT_TYPE_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
                {fieldError(formErrors, "client_type") && (
                  <span className="mt-1 block text-xs text-red-600">
                    {fieldError(formErrors, "client_type")}
                  </span>
                )}
              </label>

              <label className="text-sm font-medium text-[#53627A]">
                Statut commercial
                <select
                  value={clientForm.status}
                  onChange={(event) =>
                    setClientForm({
                      ...clientForm,
                      status: event.target
                        .value as ClientForm["status"],
                    })
                  }
                  className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2"
                >
                  {CLIENT_STATUS_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
                {fieldError(formErrors, "commercial_status") && (
                  <span className="mt-1 block text-xs text-red-600">
                    {fieldError(
                      formErrors,
                      "commercial_status",
                    )}
                  </span>
                )}
              </label>

              <label className="text-sm font-medium text-[#53627A]">
                Statut de suivi
                <select
                  value={clientForm.followUpStatus}
                  onChange={(event) =>
                    setClientForm({
                      ...clientForm,
                      followUpStatus: event.target
                        .value as ClientForm["followUpStatus"],
                    })
                  }
                  className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2"
                >
                  {FOLLOW_UP_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
                {fieldError(formErrors, "follow_up_status") && (
                  <span className="mt-1 block text-xs text-red-600">
                    {fieldError(
                      formErrors,
                      "follow_up_status",
                    )}
                  </span>
                )}
              </label>
            </div>

            <label className="block text-sm font-medium text-[#53627A]">
              Notes
              <textarea
                rows={3}
                value={clientForm.notes}
                onChange={(event) =>
                  setClientForm({
                    ...clientForm,
                    notes: event.target.value,
                  })
                }
                className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 outline-none focus:border-[#B58A3D]"
              />
              {fieldError(formErrors, "notes") && (
                <span className="mt-1 block text-xs text-red-600">
                  {fieldError(formErrors, "notes")}
                </span>
              )}
            </label>

            {error && (
              <p className="text-sm text-red-600">{error}</p>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setModal(null)}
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
        </Modal>
      )}

      {/* Search profile modal */}

      {modal === "demand" && selectedClient && (
        <Modal
          title={
            editingDemand
              ? "Modifier le profil de recherche"
              : "Ajouter un profil de recherche"
          }
          onClose={() => setModal(null)}
        >
          <form
            onSubmit={saveDemand}
            className="grid grid-cols-1 gap-4 sm:grid-cols-2"
          >
            <p className="rounded-md bg-[#F7F7ED] px-3 py-2 text-sm text-[#53627A] sm:col-span-2">
              Client :{" "}
              <strong className="text-[#142D56]">
                {editingDemand?.clientName ?? selectedClient.name}
              </strong>
            </p>

            <label className="text-sm font-medium text-[#53627A]">
              Transaction
              <select
                value={demandForm.transactionCode}
                onChange={(event) =>
                  setDemandForm({
                    ...demandForm,
                    transactionCode: event.target
                      .value as DemandForm["transactionCode"],
                  })
                }
                className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2"
              >
                {TRANSACTION_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="text-sm font-medium text-[#53627A]">
              Type de bien
              <select
                value={demandForm.propertyType}
                onChange={(event) =>
                  setDemandForm({
                    ...demandForm,
                    propertyType: event.target.value,
                  })
                }
                className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2"
              >
                {PROPERTY_TYPE_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
              {fieldError(formErrors, "property_type") && (
                <span className="mt-1 block text-xs text-red-600">
                  {fieldError(formErrors, "property_type")}
                </span>
              )}
            </label>

            <label className="text-sm font-medium text-[#53627A]">
              Ville / zone
              <input
                required
                value={demandForm.city}
                onChange={(event) =>
                  setDemandForm({
                    ...demandForm,
                    city: event.target.value,
                  })
                }
                placeholder="Ex. Hydra"
                className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2"
              />
              {fieldError(formErrors, "city") && (
                <span className="mt-1 block text-xs text-red-600">
                  {fieldError(formErrors, "city")}
                </span>
              )}
            </label>

            <label className="text-sm font-medium text-[#53627A]">
              Budget (DA)
              <input
                required
                min="1"
                type="number"
                value={demandForm.budget}
                onChange={(event) =>
                  setDemandForm({
                    ...demandForm,
                    budget: event.target.value,
                  })
                }
                className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2"
              />
              {fieldError(formErrors, "budget") && (
                <span className="mt-1 block text-xs text-red-600">
                  {fieldError(formErrors, "budget")}
                </span>
              )}
            </label>

            <label className="text-sm font-medium text-[#53627A]">
              Surface minimale (m²)
              <input
                min="0"
                type="number"
                value={demandForm.surface}
                onChange={(event) =>
                  setDemandForm({
                    ...demandForm,
                    surface: event.target.value,
                  })
                }
                className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2"
              />
              {fieldError(formErrors, "surface_min") && (
                <span className="mt-1 block text-xs text-red-600">
                  {fieldError(formErrors, "surface_min")}
                </span>
              )}
            </label>

            <label className="text-sm font-medium text-[#53627A]">
              Nombre de pièces minimum
              <input
                min="0"
                type="number"
                value={demandForm.rooms}
                onChange={(event) =>
                  setDemandForm({
                    ...demandForm,
                    rooms: event.target.value,
                  })
                }
                className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2"
              />
              {fieldError(formErrors, "rooms_min") && (
                <span className="mt-1 block text-xs text-red-600">
                  {fieldError(formErrors, "rooms_min")}
                </span>
              )}
            </label>

            <label className="text-sm font-medium text-[#53627A] sm:col-span-2">
              Notes
              <textarea
                rows={3}
                value={demandForm.notes}
                onChange={(event) =>
                  setDemandForm({
                    ...demandForm,
                    notes: event.target.value,
                  })
                }
                className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2"
              />
              {fieldError(formErrors, "notes") && (
                <span className="mt-1 block text-xs text-red-600">
                  {fieldError(formErrors, "notes")}
                </span>
              )}
            </label>

            {error && (
              <p className="text-sm text-red-600 sm:col-span-2">
                {error}
              </p>
            )}

            <div className="flex justify-end gap-2 pt-2 sm:col-span-2">
              <button
                type="button"
                onClick={() => setModal(null)}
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
        </Modal>
      )}

      {/* Matching properties modal */}

      {matchesDemand && (
        <Modal
          title={`Biens correspondants — ${matchesDemand.city}`}
          onClose={() => setMatchesDemand(null)}
        >
          {getMatches(matchesDemand, properties).length === 0 ? (
            <p className="rounded-lg bg-[#F7F7ED] p-5 text-center text-sm text-[#687995]">
              Aucun bien disponible ne correspond actuellement à ce
              profil.
            </p>
          ) : (
            <div className="space-y-3">
              {getMatches(matchesDemand, properties).map(
                (property) => (
                  <div
                    key={property.id}
                    className="rounded-lg border border-[#E8E4D4] bg-[#F7F7ED] p-4"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <strong className="text-[#142D56]">
                        {property.ref} · {property.propertyTypeLabel}
                      </strong>

                      <span className="rounded-full bg-[#CDEFD0] px-2 py-1 text-xs text-[#2E8B3E]">
                        Disponible
                      </span>
                    </div>

                    <p className="mt-2 text-sm text-[#687995]">
                      {property.city} · {property.surface} m² ·{" "}
                      {property.rooms} pièce(s)
                    </p>

                    <p className="mt-1 text-sm font-semibold text-[#142D56]">
                      {money(
                        property.price,
                        property.transactionCode,
                      )}
                    </p>
                  </div>
                ),
              )}
            </div>
          )}
        </Modal>
      )}
    </div>
  );
}
