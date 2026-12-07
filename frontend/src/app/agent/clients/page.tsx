"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Search,
  Plus,
  Users,
  Phone,
  Mail,
  MapPin,
  Wallet,
  X,
  Eye,
  SlidersHorizontal,
  UserRound,
} from "lucide-react";

import type {
  AgentClient,
  ClientType,
  ClientStatus,
} from "./types";

import { getAgentClients } from "@/lib/api/agent-clients";

type FilterType = "Tous" | ClientType;

const statusStyles: Record<ClientStatus, string> = {
  Nouveau: "bg-blue-50 text-blue-700",
  "En cours": "bg-amber-50 text-amber-700",
  "À relancer": "bg-red-50 text-red-600",
  Converti: "bg-green-50 text-green-700",
};

export default function AgentClientsPage() {
  const [clients, setClients] = useState<AgentClient[]>([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState("");
  const [activeFilter, setActiveFilter] = useState<FilterType>("Tous");

  const [showAddModal, setShowAddModal] = useState(false);
  const [selectedClient, setSelectedClient] =
    useState<AgentClient | null>(null);

  const [newClient, setNewClient] = useState({
    name: "",
    email: "",
    phone: "",
    type: "Acquéreur" as ClientType,
    location: "",
    budget: "",
  });

  useEffect(() => {
    async function loadClients() {
      try {
        const data = await getAgentClients();
        setClients(data.clients);
      } catch (error) {
        console.error("Erreur de chargement des clients :", error);
      } finally {
        setLoading(false);
      }
    }

    loadClients();
  }, []);

  const filteredClients = useMemo(() => {
    return clients.filter((client) => {
      const matchesSearch =
        client.name.toLowerCase().includes(search.toLowerCase()) ||
        client.email.toLowerCase().includes(search.toLowerCase()) ||
        client.phone.includes(search);

      const matchesFilter =
        activeFilter === "Tous" || client.type === activeFilter;

      return matchesSearch && matchesFilter;
    });
  }, [clients, search, activeFilter]);

  function addClient() {
    if (
      !newClient.name.trim() ||
      !newClient.email.trim() ||
      !newClient.phone.trim()
    ) {
      alert("Veuillez remplir les champs obligatoires.");
      return;
    }

    const client: AgentClient = {
      id: Date.now(),
      ...newClient,
      status: "Nouveau",
      date: new Date().toLocaleDateString("fr-FR"),
    };

    const updatedClients = [client, ...clients];

    setClients(updatedClients);
    localStorage.setItem(
      "immo_one_agent_clients",
      JSON.stringify(updatedClients)
    );

    setNewClient({
      name: "",
      email: "",
      phone: "",
      type: "Acquéreur",
      location: "",
      budget: "",
    });

    setShowAddModal(false);
  }

  const totalAcquirers = clients.filter(
    (client) => client.type === "Acquéreur"
  ).length;

  const totalSellers = clients.filter(
    (client) => client.type === "Vendeur"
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
            Gérez vos clients et leur suivi commercial.
          </p>
        </div>

        <button
          onClick={() => setShowAddModal(true)}
          className="flex items-center justify-center gap-2 rounded-xl bg-[#142D56] px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[#1d3c70]"
        >
          <Plus size={19} />
          Ajouter un client
        </button>
      </div>

      {/* Statistics */}
      <div className="mb-7 grid grid-cols-1 gap-4 sm:grid-cols-3">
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
              <p className="text-sm text-gray-500">Acquéreurs</p>
              <h2 className="mt-2 text-3xl font-bold text-[#142D56]">
                {totalAcquirers}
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
              <p className="text-sm text-gray-500">Vendeurs</p>
              <h2 className="mt-2 text-3xl font-bold text-[#142D56]">
                {totalSellers}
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
              onChange={(e) => setSearch(e.target.value)}
              className="w-full rounded-xl border border-gray-200 bg-[#FAFAF7] py-3 pl-11 pr-4 text-sm outline-none transition focus:border-[#B58A3D]"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <SlidersHorizontal size={18} className="mr-1 text-gray-400" />

            {(["Tous", "Acquéreur", "Vendeur"] as FilterType[]).map(
              (filter) => (
                <button
                  key={filter}
                  onClick={() => setActiveFilter(filter)}
                  className={`rounded-xl px-4 py-2.5 text-sm font-medium transition ${
                    activeFilter === filter
                      ? "bg-[#142D56] text-white"
                      : "border border-gray-200 bg-white text-gray-600 hover:border-[#B58A3D]"
                  }`}
                >
                  {filter}
                </button>
              )
            )}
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
      ) : filteredClients.length === 0 ? (
        <div className="rounded-2xl border border-gray-100 bg-white p-12 text-center">
          <Users className="mx-auto mb-3 text-gray-300" size={40} />
          <p className="font-semibold text-[#142D56]">
            Aucun client trouvé
          </p>
          <p className="mt-1 text-sm text-gray-500">
            Essayez de modifier votre recherche ou vos filtres.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
          {filteredClients.map((client) => (
            <div
              key={client.id}
              className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm transition hover:-translate-y-1 hover:shadow-md"
            >
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-3">
                  <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#F1E8D7] text-lg font-bold text-[#142D56]">
                    {client.name.charAt(0).toUpperCase()}
                  </div>

                  <div>
                    <h3 className="font-bold text-[#142D56]">
                      {client.name}
                    </h3>

                    <p className="mt-1 text-xs text-gray-500">
                      Client depuis le {client.date}
                    </p>
                  </div>
                </div>

                <span
                  className={`rounded-full px-3 py-1.5 text-xs font-semibold ${
                    statusStyles[client.status]
                  }`}
                >
                  {client.status}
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
                  {client.location || "Non précisée"}
                </div>

                <div className="flex items-center gap-2 text-sm text-gray-600">
                  <Wallet size={16} className="text-[#B58A3D]" />
                  {client.budget || "Non précisé"}
                </div>
              </div>

              <div className="flex items-center justify-between">
                <span
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                    client.type === "Acquéreur"
                      ? "bg-blue-50 text-blue-700"
                      : "bg-purple-50 text-purple-700"
                  }`}
                >
                  {client.type}
                </span>

                <button
                  onClick={() => setSelectedClient(client)}
                  className="flex items-center gap-2 rounded-lg border border-[#142D56] px-3 py-2 text-xs font-semibold text-[#142D56] transition hover:bg-[#142D56] hover:text-white"
                >
                  <Eye size={15} />
                  Voir le dossier
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add client modal */}
    {/* Add client modal */}
{showAddModal && (
  <div className="fixed inset-0 z-[100] flex items-center justify-center bg-[#142D56]/50 p-4 backdrop-blur-sm">
    <div className="w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-2xl bg-white p-6 md:p-8 shadow-2xl">

      {/* Modal Header */}
      <div className="mb-7 flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-[#142D56]">
            Ajouter un client
          </h2>
          <p className="mt-1 text-sm text-gray-500">
            Remplissez les informations du nouveau client.
          </p>
        </div>

        <button
          onClick={() => setShowAddModal(false)}
          className="rounded-lg p-2 text-gray-500 transition hover:bg-gray-100 hover:text-[#142D56]"
        >
          <X size={22} />
        </button>
      </div>

      {/* Form */}
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">

        <div className="sm:col-span-2">
          <label className="mb-2 block text-sm font-semibold text-[#142D56]">
            Nom complet *
          </label>
          <input
            type="text"
            placeholder="Ex : Sarah Benali"
            value={newClient.name}
            onChange={(e) =>
              setNewClient({ ...newClient, name: e.target.value })
            }
            className="w-full rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm text-[#142D56] placeholder:text-gray-400 outline-none transition focus:border-[#B58A3D] focus:ring-2 focus:ring-[#B58A3D]/15"
          />
        </div>

        <div>
          <label className="mb-2 block text-sm font-semibold text-[#142D56]">
            Adresse email *
          </label>
          <input
            type="email"
            placeholder="exemple@gmail.com"
            value={newClient.email}
            onChange={(e) =>
              setNewClient({ ...newClient, email: e.target.value })
            }
            className="w-full rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm text-[#142D56] placeholder:text-gray-400 outline-none transition focus:border-[#B58A3D] focus:ring-2 focus:ring-[#B58A3D]/15"
          />
        </div>

        <div>
          <label className="mb-2 block text-sm font-semibold text-[#142D56]">
            Numéro de téléphone *
          </label>
          <input
            type="tel"
            placeholder="0550 00 00 00"
            value={newClient.phone}
            onChange={(e) =>
              setNewClient({ ...newClient, phone: e.target.value })
            }
            className="w-full rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm text-[#142D56] placeholder:text-gray-400 outline-none transition focus:border-[#B58A3D] focus:ring-2 focus:ring-[#B58A3D]/15"
          />
        </div>

        <div>
          <label className="mb-2 block text-sm font-semibold text-[#142D56]">
            Type de client *
          </label>
          <select
            value={newClient.type}
            onChange={(e) =>
              setNewClient({
                ...newClient,
                type: e.target.value as ClientType,
              })
            }
            className="w-full rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm text-[#142D56] outline-none transition focus:border-[#B58A3D] focus:ring-2 focus:ring-[#B58A3D]/15"
          >
            <option value="Acquéreur">Acquéreur</option>
            <option value="Vendeur">Vendeur</option>
          </select>
        </div>

        <div>
          <label className="mb-2 block text-sm font-semibold text-[#142D56]">
            Localisation souhaitée
          </label>
          <input
            type="text"
            placeholder="Ex : Hydra, Alger"
            value={newClient.location}
            onChange={(e) =>
              setNewClient({ ...newClient, location: e.target.value })
            }
            className="w-full rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm text-[#142D56] placeholder:text-gray-400 outline-none transition focus:border-[#B58A3D] focus:ring-2 focus:ring-[#B58A3D]/15"
          />
        </div>

        <div>
          <label className="mb-2 block text-sm font-semibold text-[#142D56]">
            Budget
          </label>
          <input
            type="text"
            placeholder="Ex : 15 000 000 DA"
            value={newClient.budget}
            onChange={(e) =>
              setNewClient({ ...newClient, budget: e.target.value })
            }
            className="w-full rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm text-[#142D56] placeholder:text-gray-400 outline-none transition focus:border-[#B58A3D] focus:ring-2 focus:ring-[#B58A3D]/15"
          />
        </div>
      </div>

      {/* Buttons */}
      <div className="mt-8 flex justify-end gap-3 border-t border-gray-100 pt-5">
        <button
          onClick={() => setShowAddModal(false)}
          className="rounded-xl border border-gray-200 px-5 py-3 text-sm font-semibold text-gray-600 transition hover:bg-gray-50"
        >
          Annuler
        </button>

        <button
          onClick={addClient}
          className="rounded-xl bg-[#142D56] px-6 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[#1d3c70]"
        >
          Ajouter
        </button>
      </div>
    </div>
  </div>
)}
          {/* Client details modal */}
      {selectedClient && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-[#142D56]/50 p-4 backdrop-blur-sm">
          <div className="w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-2xl bg-white p-6 md:p-8 shadow-2xl">

            {/* Header */}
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
                onClick={() => setSelectedClient(null)}
                className="rounded-lg p-2 text-gray-500 transition hover:bg-gray-100 hover:text-[#142D56]"
              >
                <X size={22} />
              </button>
            </div>

            {/* Client identity */}
            <div className="mb-7 flex items-center gap-4 rounded-2xl bg-[#F7F7ED] p-5">
              <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-[#EDE2CC] text-2xl font-bold text-[#142D56]">
                {selectedClient.name.charAt(0).toUpperCase()}
              </div>

              <div>
                <h3 className="text-xl font-bold text-[#142D56]">
                  {selectedClient.name}
                </h3>
                <p className="mt-1 text-sm font-medium text-gray-600">
                  {selectedClient.type}
                </p>
              </div>
            </div>

            {/* Information cards */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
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
                  Localisation
                </p>
                <p className="text-sm font-semibold text-[#142D56]">
                  {selectedClient.location || "Non précisée"}
                </p>
              </div>

              <div className="rounded-xl border border-gray-200 p-4">
                <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-gray-500">
                  Budget
                </p>
                <p className="text-sm font-semibold text-[#142D56]">
                  {selectedClient.budget || "Non précisé"}
                </p>
              </div>

              <div className="rounded-xl border border-gray-200 p-4">
                <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-gray-500">
                  Date d'ajout
                </p>
                <p className="text-sm font-semibold text-[#142D56]">
                  {selectedClient.date}
                </p>
              </div>

              <div className="rounded-xl border border-gray-200 p-4">
                <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-gray-500">
                  Statut
                </p>
                <span
                  className={`inline-block rounded-full px-3 py-1.5 text-xs font-semibold ${statusStyles[selectedClient.status]}`}
                >
                  {selectedClient.status}
                </span>
              </div>
            </div>

            {/* Footer */}
            <button
              onClick={() => setSelectedClient(null)}
              className="mt-7 w-full rounded-xl bg-[#142D56] py-3.5 text-sm font-bold text-white transition hover:bg-[#1d3c70]"
            >
              Fermer
            </button>
          </div>
        </div>
      )}

    </div>
  );
}