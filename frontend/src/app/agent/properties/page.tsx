"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

import {
  BedDouble,
  Building2,
  CheckCircle2,
  Clock,
  Eye,
  Handshake,
  Home,
  Images,
  Loader2,
  MapPin,
  Maximize2,
  Search,
  X,
} from "lucide-react";

import {
  formatLocation,
  formatPrice,
} from "@/lib/api/manager-adapters";
import { apiErrorMessage } from "@/lib/api/bff-client";
import { getPropertiesData } from "@/lib/api/properties";

import type { Property, Status } from "@/app/manager/properties/types";

const statuses: Status[] = [
  "Disponible",
  "Réservé",
  "En négociation",
  "Vendu",
  "Loué",
  "Archivé",
];

const statusStyles: Record<Status, string> = {
  Disponible: "bg-green-50 text-green-700 border-green-200",
  Réservé: "bg-blue-50 text-blue-700 border-blue-200",
  "En négociation": "bg-amber-50 text-amber-700 border-amber-200",
  Vendu: "bg-purple-50 text-purple-700 border-purple-200",
  Loué: "bg-pink-50 text-pink-700 border-pink-200",
  Archivé: "bg-gray-100 text-gray-600 border-gray-200",
};

function numberOrDash(value: number | null): string {
  return value === null ? "—" : String(value);
}

export default function AgentPropertiesPage() {
  const [properties, setProperties] = useState<Property[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [search, setSearch] = useState("");
  const [selectedStatus, setSelectedStatus] = useState("Tous");
  const [selectedTransaction, setSelectedTransaction] = useState("Tous");

  const [selectedProperty, setSelectedProperty] =
    useState<Property | null>(null);

  const loadProperties = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const data = await getPropertiesData();
      setProperties(data.properties);
    } catch (loadError) {
      setError(
        apiErrorMessage(
          loadError,
          "Impossible de charger les biens.",
        ),
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadProperties();
  }, [loadProperties]);

  const availableCount = properties.filter(
    (property) => property.status === "Disponible",
  ).length;

  const reservedCount = properties.filter(
    (property) => property.status === "Réservé",
  ).length;

  const negotiationCount = properties.filter(
    (property) => property.status === "En négociation",
  ).length;

  const soldCount = properties.filter(
    (property) =>
      property.status === "Vendu" || property.status === "Loué",
  ).length;

  const filteredProperties = useMemo(() => {
    const query = search.trim().toLowerCase();

    return properties.filter((property) => {
      const haystack = [
        property.reference,
        property.type,
        property.city,
        property.zone,
        property.address,
      ]
        .join(" ")
        .toLowerCase();

      const matchesSearch = haystack.includes(query);

      const matchesStatus =
        selectedStatus === "Tous" ||
        property.status === selectedStatus;

      const matchesTransaction =
        selectedTransaction === "Tous" ||
        property.transaction === selectedTransaction;

      return (
        matchesSearch && matchesStatus && matchesTransaction
      );
    });
  }, [properties, search, selectedStatus, selectedTransaction]);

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
            Consultez les biens immobiliers de votre agence.
          </p>
        </div>

        <span className="w-fit rounded-full border border-[#D8D2C0] bg-white px-4 py-2 text-xs font-semibold text-[#687995]">
          Lecture seule
        </span>
      </div>

      {/* ERROR */}

      {error && (
        <div
          role="alert"
          className="mb-5 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-600"
        >
          <span>{error}</span>

          <button
            type="button"
            onClick={() => void loadProperties()}
            className="rounded-lg border border-red-300 px-3 py-1.5 text-xs font-semibold hover:bg-red-100"
          >
            Réessayer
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
              placeholder="Rechercher par référence, type ou localisation..."
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              className="w-full rounded-xl border border-gray-200 bg-[#FAFAF7] py-3 pl-11 pr-4 text-sm text-[#142D56] outline-none transition focus:border-[#CBA45C]"
            />
          </div>

          <select
            value={selectedStatus}
            onChange={(event) =>
              setSelectedStatus(event.target.value)
            }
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
            onChange={(event) =>
              setSelectedTransaction(event.target.value)
            }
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
              type="button"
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
          <Loader2
            size={32}
            className="animate-spin text-[#CBA45C]"
          />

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
            Essayez de modifier vos filtres.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-3">
          {filteredProperties.map((property) => (
            <div
              key={property.id}
              className="overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-sm transition hover:-translate-y-1 hover:shadow-md"
            >
              {/* PHOTO PLACEHOLDER */}

              <div className="relative flex h-52 items-center justify-center overflow-hidden bg-gradient-to-br from-[#E9EDF5] via-[#F4F0E4] to-[#E5E9F0]">
                <div className="text-center text-[#142D56]/60">
                  <Building2 size={58} className="mx-auto" />

                  <p className="mt-2 flex items-center justify-center gap-1 text-xs font-semibold">
                    <Images size={14} />
                    {property.photoCount > 0
                      ? `${property.photoCount} photo(s)`
                      : "Aucune photo"}
                  </p>

                  <p className="mt-1 text-[10px]">
                    Aperçu non disponible
                  </p>
                </div>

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
                      {property.reference}
                    </h3>

                    <p className="mt-1 text-xs text-[#687995]">
                      {property.type}
                    </p>
                  </div>
                </div>

                <div className="mb-4 flex items-center gap-1.5 text-sm text-[#687995]">
                  <MapPin size={15} className="text-[#CBA45C]" />

                  {formatLocation(property)}
                </div>

                <p className="mb-4 text-lg font-bold text-[#CBA45C]">
                  {formatPrice(
                    property.price,
                    property.transactionCode,
                  )}
                </p>

                <div className="mb-5 flex items-center gap-5 border-y border-gray-100 py-3 text-xs text-[#687995]">
                  <span className="flex items-center gap-1.5">
                    <Maximize2 size={15} />
                    {numberOrDash(property.surface)} m²
                  </span>

                  <span className="flex items-center gap-1.5">
                    <BedDouble size={15} />
                    {numberOrDash(property.bedrooms)} chambres
                  </span>

                  <span>
                    {numberOrDash(property.rooms)} pièces
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => setSelectedProperty(property)}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#142D56] py-2.5 text-xs font-semibold text-white transition hover:bg-[#203D6D]"
                >
                  <Eye size={16} />
                  Voir détails
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* DETAILS MODAL */}

      {selectedProperty && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#142D56]/50 p-4 backdrop-blur-sm">
          <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-gray-100 p-5">
              <h2 className="text-lg font-bold text-[#142D56]">
                Détails du bien
              </h2>

              <button
                type="button"
                onClick={() => setSelectedProperty(null)}
                aria-label="Fermer"
                className="rounded-lg p-2 text-gray-500 hover:bg-gray-100"
              >
                <X size={20} />
              </button>
            </div>

            <div className="p-5">
              <div className="mb-5 flex h-56 w-full flex-col items-center justify-center rounded-xl bg-gradient-to-br from-[#E9EDF5] via-[#F4F0E4] to-[#E5E9F0] text-[#142D56]/60">
                <Building2 size={58} />

                <p className="mt-2 flex items-center gap-1 text-sm font-semibold">
                  <Images size={16} />
                  {selectedProperty.photoCount > 0
                    ? `${selectedProperty.photoCount} photo(s)`
                    : "Aucune photo"}
                </p>

                <p className="mt-1 text-xs">
                  Aperçu non disponible
                </p>
              </div>

              <h3 className="text-xl font-bold text-[#142D56]">
                {selectedProperty.reference}
              </h3>

              <p className="mt-2 flex items-center gap-2 text-sm text-[#687995]">
                <MapPin size={16} className="text-[#CBA45C]" />
                {formatLocation(selectedProperty)}
              </p>

              <p className="my-4 text-xl font-bold text-[#CBA45C]">
                {formatPrice(
                  selectedProperty.price,
                  selectedProperty.transactionCode,
                )}
              </p>

              <div className="grid grid-cols-2 gap-3">
                <DetailItem
                  label="Type"
                  value={selectedProperty.type}
                />
                <DetailItem
                  label="Transaction"
                  value={selectedProperty.transaction}
                />
                <DetailItem
                  label="Surface"
                  value={
                    selectedProperty.surface === null
                      ? "Non précisée"
                      : `${selectedProperty.surface} m²`
                  }
                />
                <DetailItem
                  label="Pièces"
                  value={numberOrDash(selectedProperty.rooms)}
                />
                <DetailItem
                  label="Chambres"
                  value={numberOrDash(selectedProperty.bedrooms)}
                />
                <DetailItem
                  label="Statut"
                  value={selectedProperty.status}
                />
                <DetailItem
                  label="Agent"
                  value={selectedProperty.agent ?? "Non attribué"}
                />
                <DetailItem
                  label="Photos"
                  value={String(selectedProperty.photoCount)}
                />
              </div>

              <div className="mt-5 rounded-xl bg-[#F7F7ED] p-4">
                <h4 className="mb-2 text-sm font-bold text-[#142D56]">
                  Adresse
                </h4>

                <p className="text-sm leading-6 text-[#687995]">
                  {selectedProperty.address}
                  {selectedProperty.zone
                    ? `, ${selectedProperty.zone}`
                    : ""}
                  {selectedProperty.city
                    ? `, ${selectedProperty.city}`
                    : ""}
                </p>
              </div>

              <button
                type="button"
                onClick={() => setSelectedProperty(null)}
                className="mt-5 flex w-full items-center justify-center rounded-xl bg-[#142D56] py-3 text-sm font-semibold text-white hover:bg-[#203D6D]"
              >
                Fermer
              </button>
            </div>
          </div>
        </div>
      )}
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
        <p className="text-sm text-[#687995]">{title}</p>

        <div
          className={`flex h-11 w-11 items-center justify-center rounded-xl ${colors[color]}`}
        >
          {icon}
        </div>
      </div>

      <p className="mt-4 text-3xl font-bold text-[#142D56]">
        {value}
      </p>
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
      <p className="text-xs text-[#687995]">{label}</p>

      <p className="mt-1 text-sm font-semibold text-[#142D56]">
        {value}
      </p>
    </div>
  );
}
