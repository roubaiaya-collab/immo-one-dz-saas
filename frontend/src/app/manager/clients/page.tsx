"use client";

import { useEffect, useMemo, useState } from "react";

import {
  Search,
  Plus,
  Pencil,
  Trash2,
  X,
  UserRound,
  Phone,
  ChevronDown,
  Home,
  MapPin,
  BedDouble,
  Ruler,
  Eye,
} from "lucide-react";

import {
  createClient,
  createDemand,
  deleteClient,
  deleteDemand,
  getAvailableProperties,
  getClientsData,
  updateClient,
  updateClientStatus,
  updateDemand,
} from "@/lib/api/clients";

import type {
  ActiveDemand,
  AvailableProperty,
  Client,
  ClientStatus,
  ClientsData,
  DemandTransaction,
} from "./types";

/* ---------- INITIAL FORMS ---------- */

const EMPTY_CLIENT: Omit<Client, "id"> = {
  name: "",
  phone: "",
  agent: "",
  status: "En attente",
};

const EMPTY_DEMAND: Omit<ActiveDemand, "id"> = {
  clientId: 0,
  transaction: "Achat",
  propertyType: "Appartement",
  city: "",
  budget: 0,
  surface: 0,
  rooms: 0,
};

/* ---------- HELPERS ---------- */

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

function money(
  value: number,
  transaction: DemandTransaction
) {
  return transaction === "Location"
    ? `${value.toLocaleString("fr-FR")} DA/mois`
    : `${value.toLocaleString("fr-FR")} DA`;
}

/* ---------- MATCHING ---------- */

function getMatches(
  demand: ActiveDemand,
  properties: AvailableProperty[]
) {
  return properties.filter((property) => {
    if (property.status !== "Disponible") {
      return false;
    }

    const sameTransaction =
      property.transaction === demand.transaction;

    const sameType =
      property.propertyType.toLowerCase() ===
      demand.propertyType.toLowerCase();

    const sameCity =
      property.city.toLowerCase() ===
      demand.city.toLowerCase();

    const withinBudget =
      property.price <= demand.budget;

    const surfaceClose =
      property.surface >= demand.surface * 0.8;

    const roomsClose =
      property.rooms >= demand.rooms;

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

/* ---------- MODAL ---------- */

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
          >
            <X size={20} />
          </button>
        </div>

        {children}

      </div>
    </div>
  );
}

/* ---------- MAIN PAGE ---------- */

export default function ClientsPage() {
  const [data, setData] = useState<ClientsData | null>(null);

  const [properties, setProperties] = useState<
    AvailableProperty[]
  >([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [search, setSearch] = useState("");

  const [selectedClientId, setSelectedClientId] =
    useState<number | null>(null);

  const [activeStatusId, setActiveStatusId] =
    useState<number | null>(null);

  const [modal, setModal] = useState<
    "client" | "demand" | null
  >(null);

  const [editingClient, setEditingClient] =
    useState<Client | null>(null);

  const [editingDemand, setEditingDemand] =
    useState<ActiveDemand | null>(null);

  const [clientForm, setClientForm] = useState(EMPTY_CLIENT);

  const [demandForm, setDemandForm] =
    useState(EMPTY_DEMAND);

  const [matchesDemand, setMatchesDemand] =
    useState<ActiveDemand | null>(null);

  const [saving, setSaving] = useState(false);

  /* ---------- LOAD DATA ---------- */

  async function refresh() {
    const [clientsData, availableProperties] =
      await Promise.all([
        getClientsData(),
        getAvailableProperties(),
      ]);

    setData(clientsData);
    setProperties(availableProperties);

    setSelectedClientId((current) => {
      if (
        current &&
        clientsData.clients.some(
          (client) => client.id === current
        )
      ) {
        return current;
      }

      return clientsData.clients[0]?.id ?? null;
    });
  }

  useEffect(() => {
    async function load() {
      try {
        await refresh();
      } catch {
        setError("Impossible de charger les données.");
      } finally {
        setLoading(false);
      }
    }

    void load();
  }, []);

  /* ---------- SEARCH ---------- */

  const filteredClients = useMemo(() => {
    if (!data) return [];

    const query = search.toLowerCase().trim();

    return data.clients.filter(
      (client) =>
        client.name.toLowerCase().includes(query) ||
        client.phone.toLowerCase().includes(query) ||
        client.agent.toLowerCase().includes(query)
    );
  }, [data, search]);

  /* ---------- SELECTED CLIENT ---------- */

  const selectedClient =
    data?.clients.find(
      (client) => client.id === selectedClientId
    ) ?? null;

  const selectedDemands =
    data?.demands.filter(
      (demand) => demand.clientId === selectedClientId
    ) ?? [];

  /* ---------- CHANGE STATUS ---------- */

  async function changeStatus(
    clientId: number,
    status: ClientStatus
  ) {
    try {
      setData(
        await updateClientStatus(clientId, status)
      );

      setActiveStatusId(null);
    } catch {
      setError("Impossible de modifier le statut.");
    }
  }

  /* ---------- CLIENT CRUD ---------- */

  function openNewClient() {
    setEditingClient(null);
    setClientForm(EMPTY_CLIENT);
    setModal("client");
  }

  function openEditClient(client: Client) {
    setEditingClient(client);

    setClientForm({
      name: client.name,
      phone: client.phone,
      agent: client.agent,
      status: client.status,
    });

    setModal("client");
  }

  async function saveClient(
    event: React.FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    if (
      !clientForm.name.trim() ||
      !clientForm.phone.trim() ||
      !clientForm.agent.trim()
    ) {
      return;
    }

    setSaving(true);

    try {
      const result = editingClient
        ? await updateClient(
            editingClient.id,
            clientForm
          )
        : await createClient(clientForm);

      setData(result);

      if (!editingClient) {
        const created = result.clients[0];

        if (created) {
          setSelectedClientId(created.id);
        }
      }

      setModal(null);
    } catch {
      setError("Impossible d'enregistrer le client.");
    } finally {
      setSaving(false);
    }
  }

  async function removeClient(client: Client) {
    const confirmed = window.confirm(
      `Supprimer le client ${client.name} et ses demandes ?`
    );

    if (!confirmed) return;

    try {
      const result = await deleteClient(client.id);

      setData(result);

      setSelectedClientId(
        result.clients[0]?.id ?? null
      );
    } catch {
      setError("Impossible de supprimer le client.");
    }
  }

  /* ---------- DEMAND CRUD ---------- */

  function openNewDemand() {
    if (!selectedClient) return;

    setEditingDemand(null);

    setDemandForm({
      ...EMPTY_DEMAND,
      clientId: selectedClient.id,
    });

    setModal("demand");
  }

  function openEditDemand(demand: ActiveDemand) {
    setEditingDemand(demand);
    setDemandForm({ ...demand });
    setModal("demand");
  }

  async function saveDemand(
    event: React.FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    if (
      !demandForm.city.trim() ||
      demandForm.budget <= 0 ||
      demandForm.surface <= 0 ||
      demandForm.rooms <= 0
    ) {
      return;
    }

    setSaving(true);

    try {
      const result = editingDemand
        ? await updateDemand(
            editingDemand.id,
            demandForm
          )
        : await createDemand(demandForm);

      setData(result);
      setModal(null);
    } catch {
      setError("Impossible d'enregistrer la demande.");
    } finally {
      setSaving(false);
    }
  }

  async function removeDemand(demand: ActiveDemand) {
    const confirmed = window.confirm(
      "Supprimer cette demande ?"
    );

    if (!confirmed) return;

    try {
      setData(await deleteDemand(demand.id));
    } catch {
      setError("Impossible de supprimer la demande.");
    }
  }

  /* ---------- LOADING ---------- */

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

  /* ---------- RENDER ---------- */

  return (
    <div className="min-h-screen bg-[#FFFBE8] px-4 py-5 md:px-6">

      {/* HEADER */}

      <div className="mb-6 flex flex-wrap items-start justify-between gap-3">

        <div>
          <h1 className="text-2xl font-bold text-[#142D56]">
            Clients et demandes
          </h1>

          <p className="mt-1 text-sm text-[#687995]">
            Gérez vos fiches clients et leurs besoins immobiliers.
          </p>
        </div>

        <span className="rounded-full bg-[#142D56] px-4 py-2 text-xs font-semibold text-white">
          Manager
        </span>

      </div>

      {/* ERROR */}

      {error && (
        <div className="mb-4 flex items-center justify-between rounded-lg border border-red-200 bg-red-50 px-4 py-2 text-sm text-red-700">
          {error}

          <button onClick={() => setError("")}>
            <X size={16} />
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-[1.25fr_0.9fr]">

        {/* CLIENTS TABLE */}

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
                  onChange={(e) => setSearch(e.target.value)}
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

          {/* TABLE HEADER */}

          <div className="grid grid-cols-[1.2fr_1fr_0.8fr_1fr] gap-2 border-b border-[#E8E4D4] px-4 py-3 text-xs font-bold uppercase tracking-wide text-[#7C8798]">

            <span>Client</span>
            <span>Téléphone</span>
            <span>Agent</span>
            <span>Statut</span>

          </div>

          {/* TABLE ROWS */}

          {filteredClients.length === 0 ? (
            <p className="p-8 text-center text-sm text-[#687995]">
              Aucun client trouvé.
            </p>
          ) : (
            filteredClients.map((client) => (

              <div
                key={client.id}
                onClick={() =>
                  setSelectedClientId(client.id)
                }
                className={`grid cursor-pointer grid-cols-[1.2fr_1fr_0.8fr_1fr] items-center gap-2 border-b border-[#ECE9DD] px-4 py-4 text-sm transition hover:bg-[#F0EFDF] ${
                  selectedClientId === client.id
                    ? "bg-[#EFEDDA]"
                    : ""
                }`}
              >

                <div className="min-w-0">

                  <p className="truncate font-semibold text-[#142D56]">
                    {client.name}
                  </p>

                  <div className="mt-1 flex gap-2">

                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        openEditClient(client);
                      }}
                      className="text-[#8A713D] hover:text-[#142D56]"
                      title="Modifier"
                    >
                      <Pencil size={14} />
                    </button>

                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        void removeClient(client);
                      }}
                      className="text-red-500 hover:text-red-700"
                      title="Supprimer"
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

                {/* STATUS DROPDOWN */}

                <div
                  className="relative"
                  onClick={(e) => e.stopPropagation()}
                >

                  <button
                    onClick={() =>
                      setActiveStatusId(
                        activeStatusId === client.id
                          ? null
                          : client.id
                      )
                    }
                    className={`flex max-w-full items-center gap-1 rounded-full px-2.5 py-1.5 text-xs font-semibold ${statusClass(
                      client.status
                    )}`}
                  >
                    <span className="truncate">
                      {client.status}
                    </span>

                    <ChevronDown size={13} />
                  </button>

                  {activeStatusId === client.id && (

                    <div className="absolute right-0 top-9 z-20 w-44 rounded-md border border-gray-200 bg-white p-1 shadow-lg">

                      {(
                        [
                          "En négociation",
                          "En attente",
                          "Satisfait",
                        ] as ClientStatus[]
                      ).map((status) => (

                        <button
                          key={status}
                          onClick={() =>
                            void changeStatus(
                              client.id,
                              status
                            )
                          }
                          className={`block w-full rounded px-3 py-2 text-left text-xs hover:bg-gray-100 ${
                            client.status === status
                              ? "font-bold text-[#142D56]"
                              : "text-gray-700"
                          }`}
                        >
                          {status}
                        </button>

                      ))}

                    </div>

                  )}

                </div>

              </div>

            ))
          )}

          <p className="px-4 py-3 text-xs text-[#8792A5]">
            {filteredClients.length} client(s)
          </p>

        </section>

        {/* CLIENT DEMANDS */}

        <section className="rounded-md border border-[#E8E4D4] bg-[#F7F7ED] p-4 shadow-sm">

          <div className="mb-4 flex items-center justify-between gap-2">

            <div>
              <h2 className="font-bold text-[#142D56]">
                Demandes du client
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

              {/* SELECTED CLIENT */}

              <div className="mb-4 rounded-lg bg-[#EFEDDA] p-3">

                <div className="flex items-center gap-2 font-semibold text-[#142D56]">
                  <UserRound size={16} />
                  {selectedClient.name}
                </div>

                <div className="mt-2 flex items-center gap-2 text-xs text-[#687995]">
                  <Phone size={13} />
                  {selectedClient.phone}
                </div>

              </div>

              {/* DEMANDS */}

              {selectedDemands.length === 0 ? (

                <p className="rounded-lg border border-dashed border-[#D9D3BD] p-6 text-center text-sm text-[#687995]">
                  Ce client n'a pas encore de demande.
                </p>

              ) : (

                selectedDemands.map((demand) => {

                  const matches = getMatches(
                    demand,
                    properties
                  );

                  const availableForTransaction =
                    properties.filter(
                      (property) =>
                        property.status === "Disponible" &&
                        property.transaction ===
                          demand.transaction
                    );

                  const percentage =
                    availableForTransaction.length > 0
                      ? Math.round(
                          (matches.length /
                            availableForTransaction.length) *
                            100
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
                            {demand.propertyType}
                          </h3>

                          <p className="mt-1 flex items-center gap-1 text-xs text-[#687995]">
                            <MapPin size={13} />
                            {demand.city}
                          </p>

                        </div>

                        <div className="flex gap-2">

                          <button
                            onClick={() =>
                              openEditDemand(demand)
                            }
                            className="text-[#8A713D]"
                            title="Modifier"
                          >
                            <Pencil size={15} />
                          </button>

                          <button
                            onClick={() =>
                              void removeDemand(demand)
                            }
                            className="text-red-500"
                            title="Supprimer"
                          >
                            <Trash2 size={15} />
                          </button>

                        </div>

                      </div>

                      <div className="grid grid-cols-2 gap-3 text-xs text-[#53627A]">

                        <span className="flex items-center gap-1">
                          <Home size={13} />
                          Budget : {money(
                            demand.budget,
                            demand.transaction
                          )}
                        </span>

                        <span className="flex items-center gap-1">
                          <Ruler size={13} />
                          {demand.surface} m²
                        </span>

                        <span className="flex items-center gap-1">
                          <BedDouble size={13} />
                          {demand.rooms} pièce(s)
                        </span>

                      </div>

                      {/* MATCHING */}

                      <div className="mt-4 border-t border-[#EEEBDD] pt-3">

                        <div className="mb-2 flex items-center justify-between text-xs">

                          <span className="font-semibold text-[#142D56]">
                            Correspondance avec les biens disponibles
                          </span>

                          <span className="font-bold text-[#2E8B57]">
                            {percentage}% · {matches.length} bien(s)
                          </span>

                        </div>

                        <div className="h-2 overflow-hidden rounded-full bg-[#E8E8DE]">

                          <div
                            className="h-full rounded-full bg-[#72B77A]"
                            style={{
                              width: `${percentage}%`,
                            }}
                          />

                        </div>

                        <button
                          onClick={() =>
                            setMatchesDemand(demand)
                          }
                          className="mt-3 flex items-center gap-1 text-xs font-semibold text-[#8A713D] hover:underline"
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

      {/* ADD / EDIT CLIENT MODAL */}

      {modal === "client" && (

        <Modal
          title={
            editingClient
              ? "Modifier le client"
              : "Ajouter un client"
          }
          onClose={() => setModal(null)}
        >

          <form
            onSubmit={saveClient}
            className="space-y-4"
          >

            <label className="block text-sm font-medium text-[#53627A]">
              Nom complet

              <input
                required
                value={clientForm.name}
                onChange={(e) =>
                  setClientForm({
                    ...clientForm,
                    name: e.target.value,
                  })
                }
                className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 outline-none focus:border-[#B58A3D]"
              />
            </label>

            <label className="block text-sm font-medium text-[#53627A]">
              Téléphone

              <input
                required
                value={clientForm.phone}
                onChange={(e) =>
                  setClientForm({
                    ...clientForm,
                    phone: e.target.value,
                  })
                }
                className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 outline-none focus:border-[#B58A3D]"
              />
            </label>

            <label className="block text-sm font-medium text-[#53627A]">
              Agent responsable

              <input
                required
                value={clientForm.agent}
                onChange={(e) =>
                  setClientForm({
                    ...clientForm,
                    agent: e.target.value,
                  })
                }
                className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 outline-none focus:border-[#B58A3D]"
              />
            </label>

            <label className="block text-sm font-medium text-[#53627A]">
              Statut

              <select
                value={clientForm.status}
                onChange={(e) =>
                  setClientForm({
                    ...clientForm,
                    status: e.target.value as ClientStatus,
                  })
                }
                className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2"
              >
                <option>En négociation</option>
                <option>En attente</option>
                <option>Satisfait</option>
              </select>
            </label>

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
                {saving
                  ? "Enregistrement..."
                  : "Enregistrer"}
              </button>

            </div>

          </form>

        </Modal>

      )}

      {/* ADD / EDIT DEMAND MODAL */}

      {modal === "demand" && selectedClient && (

        <Modal
          title={
            editingDemand
              ? "Modifier la demande"
              : "Ajouter une demande"
          }
          onClose={() => setModal(null)}
        >

          <form
            onSubmit={saveDemand}
            className="grid grid-cols-1 gap-4 sm:grid-cols-2"
          >

            <label className="text-sm font-medium text-[#53627A]">
              Transaction

              <select
                value={demandForm.transaction}
                onChange={(e) =>
                  setDemandForm({
                    ...demandForm,
                    transaction: e.target.value as DemandTransaction,
                  })
                }
                className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2"
              >
                <option>Achat</option>
                <option>Location</option>
              </select>
            </label>

            <label className="text-sm font-medium text-[#53627A]">
              Type de bien

              <select
                value={demandForm.propertyType}
                onChange={(e) =>
                  setDemandForm({
                    ...demandForm,
                    propertyType: e.target.value,
                  })
                }
                className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2"
              >
                <option>Appartement</option>
                <option>Studio</option>
                <option>Villa</option>
                <option>Terrain</option>
                <option>Local commercial</option>
              </select>
            </label>

            <label className="text-sm font-medium text-[#53627A]">
              Ville / zone

              <input
                required
                value={demandForm.city}
                onChange={(e) =>
                  setDemandForm({
                    ...demandForm,
                    city: e.target.value,
                  })
                }
                placeholder="Ex. Hydra"
                className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2"
              />
            </label>

            <label className="text-sm font-medium text-[#53627A]">
              Budget (DA)

              <input
                required
                min="1"
                type="number"
                value={demandForm.budget || ""}
                onChange={(e) =>
                  setDemandForm({
                    ...demandForm,
                    budget: Number(e.target.value),
                  })
                }
                className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2"
              />
            </label>

            <label className="text-sm font-medium text-[#53627A]">
              Surface (m²)

              <input
                required
                min="1"
                type="number"
                value={demandForm.surface || ""}
                onChange={(e) =>
                  setDemandForm({
                    ...demandForm,
                    surface: Number(e.target.value),
                  })
                }
                className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2"
              />
            </label>

            <label className="text-sm font-medium text-[#53627A]">
              Nombre de pièces

              <input
                required
                min="1"
                type="number"
                value={demandForm.rooms || ""}
                onChange={(e) =>
                  setDemandForm({
                    ...demandForm,
                    rooms: Number(e.target.value),
                  })
                }
                className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2"
              />
            </label>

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
                {saving
                  ? "Enregistrement..."
                  : "Enregistrer"}
              </button>

            </div>

          </form>

        </Modal>

      )}

      {/* MATCHING PROPERTIES MODAL */}

      {matchesDemand && (

        <Modal
          title={`Biens correspondants — ${matchesDemand.city}`}
          onClose={() => setMatchesDemand(null)}
        >

          {getMatches(matchesDemand, properties).length === 0 ? (

            <p className="rounded-lg bg-[#F7F7ED] p-5 text-center text-sm text-[#687995]">
              Aucun bien disponible ne correspond actuellement à cette demande.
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
                        {property.ref} · {property.propertyType}
                      </strong>

                      <span className="rounded-full bg-[#CDEFD0] px-2 py-1 text-xs text-[#2E8B3E]">
                        Disponible
                      </span>

                    </div>

                    <p className="mt-2 text-sm text-[#687995]">
                      {property.city} · {property.surface} m² · {property.rooms} pièce(s)
                    </p>

                    <p className="mt-1 text-sm font-semibold text-[#142D56]">
                      {money(
                        property.price,
                        property.transaction
                      )}
                    </p>

                  </div>

                )
              )}

            </div>

          )}

        </Modal>

      )}

    </div>
  );
}