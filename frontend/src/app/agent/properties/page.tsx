"use client";

import { useEffect, useMemo, useState } from "react";

import {
  Plus,
  Search,
  Home,
  MapPin,
  BedDouble,
  Maximize2,
  Eye,
  Pencil,
  Trash2,
  X,
  Building2,
  CheckCircle2,
  Clock,
  Handshake,
  Loader2,
} from "lucide-react";

import {
  getAgentProperties,
  addAgentProperty,
  updateAgentPropertyStatus,
  deleteAgentProperty,
} from "@/lib/api/agent-properties";

import type {
  AgentProperty,
  PropertyStatus,
  PropertyTransaction,
} from "./types";

const statuses: PropertyStatus[] = [
  "Disponible",
  "Réservé",
  "En négociation",
  "Vendu",
  "Loué",
];

const statusStyles: Record<PropertyStatus, string> = {
  Disponible: "bg-green-50 text-green-700 border-green-200",
  Réservé: "bg-blue-50 text-blue-700 border-blue-200",
  "En négociation": "bg-amber-50 text-amber-700 border-amber-200",
  Vendu: "bg-purple-50 text-purple-700 border-purple-200",
  Loué: "bg-pink-50 text-pink-700 border-pink-200",
};

const emptyForm = {
  title: "",
  type: "Appartement",
  transaction: "Vente" as PropertyTransaction,
  location: "",
  price: "",
  surface: "",
  rooms: "",
  bedrooms: "",
  image: "",
  status: "Disponible" as PropertyStatus,
  description: "",
  dateAdded: new Date().toISOString().split("T")[0],
  clientName: "",
};

export default function AgentPropertiesPage() {
  const [properties, setProperties] = useState<AgentProperty[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [search, setSearch] = useState("");
  const [selectedStatus, setSelectedStatus] = useState("Tous");
  const [selectedTransaction, setSelectedTransaction] = useState("Tous");

  const [showAddModal, setShowAddModal] = useState(false);
  const [showDetailsModal, setShowDetailsModal] = useState(false);

  const [selectedProperty, setSelectedProperty] =
    useState<AgentProperty | null>(null);

  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    async function loadProperties() {
      try {
        setLoading(true);

        const data = await getAgentProperties();

        setProperties(data.properties);
      } catch {
        setError("Impossible de charger les biens.");
      } finally {
        setLoading(false);
      }
    }

    loadProperties();
  }, []);

  const availableCount = properties.filter(
    (p) => p.status === "Disponible"
  ).length;

  const reservedCount = properties.filter(
    (p) => p.status === "Réservé"
  ).length;

  const negotiationCount = properties.filter(
    (p) => p.status === "En négociation"
  ).length;

  const soldCount = properties.filter(
    (p) => p.status === "Vendu" || p.status === "Loué"
  ).length;

  const filteredProperties = useMemo(() => {
    return properties.filter((property) => {
      const matchesSearch =
        property.title.toLowerCase().includes(search.toLowerCase()) ||
        property.location.toLowerCase().includes(search.toLowerCase()) ||
        property.type.toLowerCase().includes(search.toLowerCase());

      const matchesStatus =
        selectedStatus === "Tous" ||
        property.status === selectedStatus;

      const matchesTransaction =
        selectedTransaction === "Tous" ||
        property.transaction === selectedTransaction;

      return (
        matchesSearch &&
        matchesStatus &&
        matchesTransaction
      );
    });
  }, [
    properties,
    search,
    selectedStatus,
    selectedTransaction,
  ]);

  async function handleAddProperty(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();

    try {
      setSaving(true);
      setError("");

      const newProperty = {
        title: form.title,
        type: form.type,
        transaction: form.transaction,
        location: form.location,
        price: Number(form.price),
        surface: Number(form.surface),
        rooms: Number(form.rooms),
        bedrooms: Number(form.bedrooms),
        image:
          form.image ||
          "https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?w=900",
        status: form.status,
        description: form.description,
        dateAdded: form.dateAdded,
        clientName: form.clientName || undefined,
      };

      const data = await addAgentProperty(newProperty);

      setProperties(data.properties);
      setForm(emptyForm);
      setShowAddModal(false);
    } catch {
      setError("Impossible d'ajouter le bien.");
    } finally {
      setSaving(false);
    }
  }

  async function handleStatusChange(
    id: number,
    status: PropertyStatus
  ) {
    try {
      const data = await updateAgentPropertyStatus(id, status);

      setProperties(data.properties);

      if (selectedProperty?.id === id) {
        const updatedProperty = data.properties.find(
          (property) => property.id === id
        );

        if (updatedProperty) {
          setSelectedProperty(updatedProperty);
        }
      }
    } catch {
      setError("Impossible de modifier le statut.");
    }
  }

  async function handleDelete(id: number) {
    const confirmed = window.confirm(
      "Voulez-vous vraiment supprimer ce bien ?"
    );

    if (!confirmed) return;

    try {
      const data = await deleteAgentProperty(id);

      setProperties(data.properties);
      setShowDetailsModal(false);
      setSelectedProperty(null);
    } catch {
      setError("Impossible de supprimer ce bien.");
    }
  }

  function openDetails(property: AgentProperty) {
    setSelectedProperty(property);
    setShowDetailsModal(true);
  }

  function formatPrice(price: number) {
    return new Intl.NumberFormat("fr-FR").format(price) + " DA";
  }

  return (
    <div className="min-h-screen bg-[#F7F7ED] p-5 md:p-8">

      {/* HEADER */}
      <div className="mb-8 flex flex-col justify-between gap-4 md:flex-row md:items-center">

        <div>
          <div className="mb-2 flex items-center gap-2">
            <Home size={25} className="text-[#CBA45C]" />

            <h1 className="text-2xl font-bold text-[#142D56]">
              Mes biens
            </h1>
          </div>

          <p className="text-sm text-[#687995]">
            Gérez et suivez les biens immobiliers de votre portefeuille.
          </p>
        </div>

        <button
          onClick={() => {
            setForm(emptyForm);
            setShowAddModal(true);
          }}
          className="flex items-center justify-center gap-2 rounded-xl bg-[#142D56] px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[#203D6D]"
        >
          <Plus size={19} />
          Ajouter un bien
        </button>

      </div>

      {/* ERROR */}
      {error && (
        <div className="mb-5 flex items-center justify-between rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-600">
          {error}

          <button onClick={() => setError("")}>
            <X size={18} />
          </button>
        </div>
      )}

      {/* STATISTICS */}
      <div className="mb-8 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">

        <StatCard
          title="Total des biens"
          value={properties.length}
          icon={<Building2 size={22} />}
          color="navy"
        />

        <StatCard
          title="Disponibles"
          value={availableCount}
          icon={<CheckCircle2 size={22} />}
          color="green"
        />

        <StatCard
          title="Réservés"
          value={reservedCount}
          icon={<Clock size={22} />}
          color="blue"
        />

        <StatCard
          title="En négociation"
          value={negotiationCount}
          icon={<Handshake size={22} />}
          color="gold"
        />

      </div>

      {/* EXTRA SUMMARY */}
      <div className="mb-6 flex items-center justify-between rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
        <div>
          <p className="text-sm text-[#687995]">
            Transactions conclues
          </p>

          <p className="mt-1 text-2xl font-bold text-[#142D56]">
            {soldCount}
          </p>
        </div>

        <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-purple-50 text-purple-600">
          <CheckCircle2 size={24} />
        </div>
      </div>

      {/* SEARCH AND FILTERS */}
      <div className="mb-6 rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">

        <div className="flex flex-col gap-4 lg:flex-row">

          <div className="relative flex-1">
            <Search
              size={19}
              className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400"
            />

            <input
              type="text"
              placeholder="Rechercher par titre, type ou localisation..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full rounded-xl border border-gray-200 bg-[#FAFAF7] py-3 pl-11 pr-4 text-sm text-[#142D56] outline-none transition focus:border-[#CBA45C]"
            />
          </div>

          <select
            value={selectedStatus}
            onChange={(e) => setSelectedStatus(e.target.value)}
            className="rounded-xl border border-gray-200 bg-[#FAFAF7] px-4 py-3 text-sm text-[#142D56] outline-none focus:border-[#CBA45C]"
          >
            <option value="Tous">Tous les statuts</option>

            {statuses.map((status) => (
              <option key={status} value={status}>
                {status}
              </option>
            ))}
          </select>

          <select
            value={selectedTransaction}
            onChange={(e) => setSelectedTransaction(e.target.value)}
            className="rounded-xl border border-gray-200 bg-[#FAFAF7] px-4 py-3 text-sm text-[#142D56] outline-none focus:border-[#CBA45C]"
          >
            <option value="Tous">Toutes les transactions</option>
            <option value="Vente">Vente</option>
            <option value="Location">Location</option>
          </select>

        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          {["Tous", ...statuses].map((status) => (
            <button
              key={status}
              onClick={() => setSelectedStatus(status)}
              className={`rounded-full px-4 py-2 text-xs font-semibold transition ${
                selectedStatus === status
                  ? "bg-[#142D56] text-white"
                  : "border border-gray-200 bg-white text-[#687995] hover:border-[#CBA45C]"
              }`}
            >
              {status}
            </button>
          ))}
        </div>

      </div>

      {/* PROPERTIES */}
      {loading ? (

        <div className="flex flex-col items-center justify-center rounded-2xl bg-white py-20">
          <Loader2 size={32} className="animate-spin text-[#CBA45C]" />

          <p className="mt-3 text-sm text-[#687995]">
            Chargement des biens...
          </p>
        </div>

      ) : filteredProperties.length === 0 ? (

        <div className="rounded-2xl border border-gray-100 bg-white py-16 text-center shadow-sm">

          <Home size={40} className="mx-auto mb-4 text-gray-300" />

          <h3 className="font-semibold text-[#142D56]">
            Aucun bien trouvé
          </h3>

          <p className="mt-2 text-sm text-[#687995]">
            Essayez de modifier vos filtres ou ajoutez un nouveau bien.
          </p>

        </div>

      ) : (

        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-3">

          {filteredProperties.map((property) => (

            <div
              key={property.id}
              className="overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-sm transition hover:-translate-y-1 hover:shadow-md"
            >

              {/* IMAGE */}
              <div className="relative h-52 overflow-hidden bg-gray-100">

                <img
                  src={property.image}
                  alt={property.title}
                  className="h-full w-full object-cover transition duration-500 hover:scale-105"
                />

                <span
                  className={`absolute right-3 top-3 rounded-full border px-3 py-1.5 text-xs font-semibold ${statusStyles[property.status]}`}
                >
                  {property.status}
                </span>

                <span className="absolute left-3 top-3 rounded-full bg-white/95 px-3 py-1.5 text-xs font-semibold text-[#142D56]">
                  {property.transaction}
                </span>

              </div>

              {/* CONTENT */}
              <div className="p-5">

                <div className="mb-2 flex items-start justify-between gap-2">

                  <div>
                    <h3 className="font-bold text-[#142D56]">
                      {property.title}
                    </h3>

                    <p className="mt-1 text-xs text-[#687995]">
                      {property.type}
                    </p>
                  </div>

                </div>

                <div className="mb-4 flex items-center gap-1.5 text-sm text-[#687995]">
                  <MapPin size={15} className="text-[#CBA45C]" />

                  {property.location}
                </div>

                <p className="mb-4 text-lg font-bold text-[#CBA45C]">
                  {formatPrice(property.price)}
                </p>

                <div className="mb-5 flex items-center gap-5 border-y border-gray-100 py-3 text-xs text-[#687995]">

                  <span className="flex items-center gap-1.5">
                    <Maximize2 size={15} />
                    {property.surface} m²
                  </span>

                  <span className="flex items-center gap-1.5">
                    <BedDouble size={15} />
                    {property.bedrooms} chambres
                  </span>

                  <span>
                    {property.rooms} pièces
                  </span>

                </div>

                {/* STATUS SELECT */}
                <div className="mb-4">
                  <label className="mb-2 block text-xs font-semibold text-[#687995]">
                    Modifier le statut
                  </label>

                  <select
                    value={property.status}
                    onChange={(e) =>
                      handleStatusChange(
                        property.id,
                        e.target.value as PropertyStatus
                      )
                    }
                    className="w-full rounded-lg border border-gray-200 bg-[#FAFAF7] px-3 py-2.5 text-xs font-semibold text-[#142D56] outline-none focus:border-[#CBA45C]"
                  >
                    {statuses.map((status) => (
                      <option key={status} value={status}>
                        {status}
                      </option>
                    ))}
                  </select>
                </div>

                {/* ACTIONS */}
                <div className="flex gap-2">

                  <button
                    onClick={() => openDetails(property)}
                    className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#142D56] py-2.5 text-xs font-semibold text-white transition hover:bg-[#203D6D]"
                  >
                    <Eye size={16} />
                    Voir détails
                  </button>

                  <button
                    onClick={() => {
                      setSelectedProperty(property);
                      setForm({
                        title: property.title,
                        type: property.type,
                        transaction: property.transaction,
                        location: property.location,
                        price: String(property.price),
                        surface: String(property.surface),
                        rooms: String(property.rooms),
                        bedrooms: String(property.bedrooms),
                        image: property.image,
                        status: property.status,
                        description: property.description,
                        dateAdded: property.dateAdded,
                        clientName: property.clientName || "",
                      });
                      setShowAddModal(true);
                    }}
                    title="Modifier"
                    className="rounded-xl border border-gray-200 p-2.5 text-[#142D56] transition hover:bg-[#FFF8E8]"
                  >
                    <Pencil size={17} />
                  </button>

                  <button
                    onClick={() => handleDelete(property.id)}
                    title="Supprimer"
                    className="rounded-xl border border-red-100 p-2.5 text-red-500 transition hover:bg-red-50"
                  >
                    <Trash2 size={17} />
                  </button>

                </div>

              </div>

            </div>

          ))}

        </div>
      )}

      {/* ADD / EDIT MODAL */}
      {showAddModal && (

        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#142D56]/50 p-4 backdrop-blur-sm">

          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white shadow-xl">

            <div className="sticky top-0 z-10 flex items-center justify-between border-b border-gray-100 bg-white p-5">

              <div>
                <h2 className="text-lg font-bold text-[#142D56]">
                  {selectedProperty ? "Modifier le bien" : "Ajouter un bien"}
                </h2>

                <p className="mt-1 text-xs text-[#687995]">
                  Remplissez les informations du bien immobilier.
                </p>
              </div>

              <button
                onClick={() => {
                  setShowAddModal(false);
                  setSelectedProperty(null);
                  setForm(emptyForm);
                }}
                className="rounded-lg p-2 text-gray-500 hover:bg-gray-100"
              >
                <X size={20} />
              </button>

            </div>

            <form onSubmit={async (e) => {
              e.preventDefault();

              if (selectedProperty) {
                try {
                  setSaving(true);

                  const data = await updateAgentPropertyStatus(
                    selectedProperty.id,
                    form.status
                  );

                  const updatedProperty = {
                    ...selectedProperty,
                    ...form,
                    price: Number(form.price),
                    surface: Number(form.surface),
                    rooms: Number(form.rooms),
                    bedrooms: Number(form.bedrooms),
                  };

                  const updatedProperties = data.properties.map((p) =>
                    p.id === selectedProperty.id ? updatedProperty : p
                  );

                  // Save the updated property through the mock storage.
                  const { updateAgentProperty } = await import(
                    "@/lib/api/agent-properties"
                  );

                  const finalData = await updateAgentProperty(
                    selectedProperty.id,
                    updatedProperty
                  );

                  setProperties(finalData.properties);
                  setSelectedProperty(null);
                  setShowAddModal(false);
                  setForm(emptyForm);
                } catch {
                  setError("Impossible de modifier le bien.");
                } finally {
                  setSaving(false);
                }
              } else {
                await handleAddProperty(e);
              }
            }} className="space-y-4 p-5">

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">

                <FormField label="Titre du bien">
                  <input
                    required
                    value={form.title}
                    onChange={(e) => setForm({ ...form, title: e.target.value })}
                    placeholder="Ex: Appartement F3"
                    className="form-input"
                  />
                </FormField>

                <FormField label="Type de bien">
                  <select
                    value={form.type}
                    onChange={(e) => setForm({ ...form, type: e.target.value })}
                    className="form-input"
                  >
                    <option>Appartement</option>
                    <option>Villa</option>
                    <option>Studio</option>
                    <option>Duplex</option>
                    <option>Terrain</option>
                    <option>Local commercial</option>
                  </select>
                </FormField>

                <FormField label="Transaction">
                  <select
                    value={form.transaction}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        transaction: e.target.value as PropertyTransaction,
                      })
                    }
                    className="form-input"
                  >
                    <option value="Vente">Vente</option>
                    <option value="Location">Location</option>
                  </select>
                </FormField>

                <FormField label="Localisation">
                  <input
                    required
                    value={form.location}
                    onChange={(e) => setForm({ ...form, location: e.target.value })}
                    placeholder="Ex: Hydra, Alger"
                    className="form-input"
                  />
                </FormField>

                <FormField label="Prix (DA)">
                  <input
                    required
                    type="number"
                    min="0"
                    value={form.price}
                    onChange={(e) => setForm({ ...form, price: e.target.value })}
                    placeholder="Ex: 15000000"
                    className="form-input"
                  />
                </FormField>

                <FormField label="Surface (m²)">
                  <input
                    required
                    type="number"
                    min="1"
                    value={form.surface}
                    onChange={(e) => setForm({ ...form, surface: e.target.value })}
                    placeholder="Ex: 120"
                    className="form-input"
                  />
                </FormField>

                <FormField label="Nombre de pièces">
                  <input
                    required
                    type="number"
                    min="1"
                    value={form.rooms}
                    onChange={(e) => setForm({ ...form, rooms: e.target.value })}
                    className="form-input"
                  />
                </FormField>

                <FormField label="Nombre de chambres">
                  <input
                    required
                    type="number"
                    min="0"
                    value={form.bedrooms}
                    onChange={(e) => setForm({ ...form, bedrooms: e.target.value })}
                    className="form-input"
                  />
                </FormField>

                <FormField label="Statut">
                  <select
                    value={form.status}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        status: e.target.value as PropertyStatus,
                      })
                    }
                    className="form-input"
                  >
                    {statuses.map((status) => (
                      <option key={status}>{status}</option>
                    ))}
                  </select>
                </FormField>

                <FormField label="Nom du client (facultatif)">
                  <input
                    value={form.clientName}
                    onChange={(e) =>
                      setForm({ ...form, clientName: e.target.value })
                    }
                    placeholder="Nom du client"
                    className="form-input"
                  />
                </FormField>

              </div>

              <FormField label="URL de l'image (facultatif)">
                <input
                  value={form.image}
                  onChange={(e) => setForm({ ...form, image: e.target.value })}
                  placeholder="https://..."
                  className="form-input"
                />
              </FormField>

              <FormField label="Description">
                <textarea
                  rows={3}
                  value={form.description}
                  onChange={(e) =>
                    setForm({ ...form, description: e.target.value })
                  }
                  placeholder="Description du bien..."
                  className="form-input resize-none"
                />
              </FormField>

              <div className="flex flex-col-reverse gap-3 border-t border-gray-100 pt-5 sm:flex-row sm:justify-end">

                <button
                  type="button"
                  onClick={() => {
                    setShowAddModal(false);
                    setSelectedProperty(null);
                    setForm(emptyForm);
                  }}
                  className="rounded-xl border border-gray-200 px-5 py-3 text-sm font-semibold text-[#687995] hover:bg-gray-50"
                >
                  Annuler
                </button>

                <button
                  type="submit"
                  disabled={saving}
                  className="flex items-center justify-center gap-2 rounded-xl bg-[#142D56] px-6 py-3 text-sm font-semibold text-white hover:bg-[#203D6D] disabled:opacity-60"
                >
                  {saving && <Loader2 size={17} className="animate-spin" />}

                  {selectedProperty ? "Enregistrer les modifications" : "Ajouter le bien"}
                </button>

              </div>

            </form>

          </div>

        </div>
      )}

      {/* DETAILS MODAL */}
      {showDetailsModal && selectedProperty && (

        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#142D56]/50 p-4 backdrop-blur-sm">

          <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl bg-white shadow-xl">

            <div className="flex items-center justify-between border-b border-gray-100 p-5">

              <h2 className="text-lg font-bold text-[#142D56]">
                Détails du bien
              </h2>

              <button
                onClick={() => setShowDetailsModal(false)}
                className="rounded-lg p-2 text-gray-500 hover:bg-gray-100"
              >
                <X size={20} />
              </button>

            </div>

            <div className="p-5">

              <img
                src={selectedProperty.image}
                alt={selectedProperty.title}
                className="mb-5 h-56 w-full rounded-xl object-cover"
              />

              <h3 className="text-xl font-bold text-[#142D56]">
                {selectedProperty.title}
              </h3>

              <p className="mt-2 flex items-center gap-2 text-sm text-[#687995]">
                <MapPin size={16} className="text-[#CBA45C]" />
                {selectedProperty.location}
              </p>

              <p className="my-4 text-xl font-bold text-[#CBA45C]">
                {formatPrice(selectedProperty.price)}
              </p>

              <div className="grid grid-cols-2 gap-3">

                <DetailItem label="Type" value={selectedProperty.type} />
                <DetailItem label="Transaction" value={selectedProperty.transaction} />
                <DetailItem label="Surface" value={`${selectedProperty.surface} m²`} />
                <DetailItem label="Pièces" value={String(selectedProperty.rooms)} />
                <DetailItem label="Chambres" value={String(selectedProperty.bedrooms)} />
                <DetailItem label="Statut" value={selectedProperty.status} />
                <DetailItem label="Client" value={selectedProperty.clientName || "Non attribué"} />
                <DetailItem label="Date d'ajout" value={selectedProperty.dateAdded} />

              </div>

              <div className="mt-5 rounded-xl bg-[#F7F7ED] p-4">

                <h4 className="mb-2 text-sm font-bold text-[#142D56]">
                  Description
                </h4>

                <p className="text-sm leading-6 text-[#687995]">
                  {selectedProperty.description || "Aucune description disponible."}
                </p>

              </div>

              <button
                onClick={() => handleDelete(selectedProperty.id)}
                className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl border border-red-100 py-3 text-sm font-semibold text-red-500 hover:bg-red-50"
              >
                <Trash2 size={17} />
                Supprimer ce bien
              </button>

            </div>

          </div>

        </div>
      )}

      <style jsx>{`
        .form-input {
          width: 100%;
          border: 1px solid #e5e7eb;
          border-radius: 10px;
          background: #fafaf7;
          padding: 11px 13px;
          font-size: 13px;
          color: #142d56;
          outline: none;
        }

        .form-input:focus {
          border-color: #cba45c;
        }
      `}</style>

    </div>
  );
}

/* STAT CARD */
function StatCard({
  title,
  value,
  icon,
  color,
}: {
  title: string;
  value: number;
  icon: React.ReactNode;
  color: "navy" | "green" | "blue" | "gold";
}) {
  const colors = {
    navy: "bg-blue-50 text-[#142D56]",
    green: "bg-green-50 text-green-600",
    blue: "bg-sky-50 text-sky-600",
    gold: "bg-amber-50 text-[#CBA45C]",
  };

  return (
    <div className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">

      <div className="flex items-center justify-between">

        <p className="text-sm text-[#687995]">
          {title}
        </p>

        <div className={`flex h-11 w-11 items-center justify-center rounded-xl ${colors[color]}`}>
          {icon}
        </div>

      </div>

      <p className="mt-4 text-3xl font-bold text-[#142D56]">
        {value}
      </p>

    </div>
  );
}

/* FORM FIELD */
function FormField({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label className="mb-2 block text-xs font-semibold text-[#687995]">
        {label}
      </label>

      {children}
    </div>
  );
}

/* DETAILS ITEM */
function DetailItem({
  label,
  value,
}: {
  label: string;
  value: string;
}) {
  return (
    <div className="rounded-xl border border-gray-100 p-3">
      <p className="text-xs text-[#687995]">
        {label}
      </p>

      <p className="mt-1 text-sm font-semibold text-[#142D56]">
        {value}
      </p>
    </div>
  );
}