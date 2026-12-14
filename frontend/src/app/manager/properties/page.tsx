"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";
import type { ChangeEvent, FormEvent } from "react";

import { Archive, Pencil, Plus, X } from "lucide-react";

import {
  archiveProperty,
  createProperty,
  getPropertiesData,
  updateProperty,
  updatePropertyStatus,
} from "@/lib/api/properties";
import {
  PROPERTY_STATUS_OPTIONS,
  PROPERTY_TYPE_OPTIONS,
  TRANSACTION_OPTIONS,
  formatLocation,
  formatPrice,
} from "@/lib/api/manager-adapters";
import {
  apiErrorMessage,
  apiFieldErrors,
} from "@/lib/api/bff-client";

import type {
  PropertiesData,
  Property,
  PropertyForm,
  Status,
} from "./types";

/* ---------- Status styles ---------- */

const STATUS_STYLE: Record<Status, string> = {
  Disponible: "bg-[#CDEFD0] text-[#2E8B3E]",
  Réservé: "bg-[#EFE3C8] text-[#B89A5A]",
  "En négociation": "bg-[#FDE3B0] text-[#D9901A]",
  Vendu: "bg-[#C9CBD0] text-[#333]",
  Loué: "bg-[#C9EFE3] text-[#2E9E7C]",
  Archivé: "bg-[#E0E0DC] text-[#666]",
};

const STATUSES = Object.keys(STATUS_STYLE) as Status[];

const EMPTY_FORM: PropertyForm = {
  reference: "",
  propertyType: "apartment",
  transactionType: "sale",
  price: "",
  address: "",
  city: "",
  zone: "",
  surface: "",
  rooms: "",
  bedrooms: "",
  status: "available",
};

const fieldClass =
  "h-[34px] w-full rounded-[6px] border border-[#8D9AB2] bg-white px-2 text-[11px] text-[#142D56] outline-none focus:border-[#B58A3D]";

const labelClass = "mb-[4px] block text-[10px] text-[#687995]";

function fieldError(
  errors: Record<string, string[]>,
  field: string,
): string | undefined {
  return errors[field]?.[0];
}

/* ---------- Page ---------- */

export default function PropertiesPage() {
  const [properties, setProperties] = useState<Property[]>([]);
  const [filter, setFilter] = useState<Status | null>(null);

  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Property | null>(null);
  const [form, setForm] = useState<PropertyForm>(EMPTY_FORM);
  const [formErrors, setFormErrors] = useState<
    Record<string, string[]>
  >({});

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [activeStatusId, setActiveStatusId] = useState<string | null>(
    null,
  );
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [archivingId, setArchivingId] = useState<string | null>(null);

  /* ---------- Load properties ---------- */

  const loadProperties = useCallback(
    async (showLoading = true) => {
      if (showLoading) setLoading(true);

      try {
        const data: PropertiesData = await getPropertiesData();
        setProperties(data.properties);
        setError("");
      } catch (loadError) {
        setError(
          apiErrorMessage(
            loadError,
            "Impossible de charger les biens immobiliers.",
          ),
        );
      } finally {
        if (showLoading) setLoading(false);
      }
    },
    [],
  );

  useEffect(() => {
    void loadProperties();
  }, [loadProperties]);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(""), 3500);
    return () => clearTimeout(timer);
  }, [notice]);

  /* ---------- Filter and counts ---------- */

  const counts = useMemo(() => {
    const result: Record<Status, number> = {
      Disponible: 0,
      Réservé: 0,
      "En négociation": 0,
      Vendu: 0,
      Loué: 0,
      Archivé: 0,
    };

    for (const property of properties) {
      result[property.status] += 1;
    }

    return result;
  }, [properties]);

  const rows = useMemo(
    () =>
      filter
        ? properties.filter((property) => property.status === filter)
        : properties,
    [filter, properties],
  );

  /* ---------- Close modal with Escape ---------- */

  useEffect(() => {
    if (!open) return;

    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };

    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  /* ---------- Open forms ---------- */

  function openCreateForm() {
    setEditing(null);
    setForm(EMPTY_FORM);
    setFormErrors({});
    setError("");
    setOpen(true);
  }

  function openEditForm(property: Property) {
    setEditing(property);
    setForm({
      reference: property.reference,
      propertyType: property.typeCode,
      transactionType: property.transactionCode,
      price: String(property.price),
      address: property.address,
      city: property.city,
      zone: property.zone,
      surface: property.surface === null ? "" : String(property.surface),
      rooms: property.rooms === null ? "" : String(property.rooms),
      bedrooms:
        property.bedrooms === null ? "" : String(property.bedrooms),
      status: property.statusCode,
    });
    setFormErrors({});
    setError("");
    setOpen(true);
  }

  function handleChange(
    event: ChangeEvent<
      HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
    >,
  ) {
    const { name, value } = event.target;
    setForm((previous) => ({ ...previous, [name]: value }));
  }

  /* ---------- Create / update ---------- */

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setFormErrors({});

    const price = Number(form.price);
    if (!form.reference.trim()) {
      setFormErrors({
        reference: ["La référence est obligatoire."],
      });
      return;
    }
    if (!Number.isFinite(price) || price <= 0) {
      setFormErrors({
        price: ["Le prix doit être supérieur à 0."],
      });
      return;
    }
    if (!form.address.trim()) {
      setFormErrors({ address: ["L'adresse est obligatoire."] });
      return;
    }
    if (!form.city.trim()) {
      setFormErrors({ city: ["La ville est obligatoire."] });
      return;
    }

    const isEdit = editing !== null;

    try {
      setSaving(true);
      if (editing) {
        await updateProperty(editing.id, form);
      } else {
        await createProperty(form);
      }

      setOpen(false);
      setEditing(null);
      setNotice(
        isEdit
          ? "Le bien a été modifié avec succès."
          : "Le bien a été ajouté avec succès.",
      );
      await loadProperties(false);
    } catch (saveError) {
      setError(
        apiErrorMessage(
          saveError,
          "Une erreur est survenue lors de l'enregistrement du bien.",
        ),
      );
      setFormErrors(apiFieldErrors(saveError));
    } finally {
      setSaving(false);
    }
  }

  /* ---------- Status change / archive ---------- */

  async function handleStatusChange(id: string, status: string) {
    try {
      setUpdatingStatus(true);
      setError("");
      await updatePropertyStatus(id, status);
      setActiveStatusId(null);
      setNotice("Le statut du bien a été mis à jour.");
      await loadProperties(false);
    } catch (statusError) {
      setError(
        apiErrorMessage(
          statusError,
          "Impossible de modifier le statut du bien.",
        ),
      );
    } finally {
      setUpdatingStatus(false);
    }
  }

  async function handleArchive(property: Property) {
    const confirmed = window.confirm(
      `Archiver le bien ${property.reference} ?`,
    );
    if (!confirmed) return;

    try {
      setArchivingId(property.id);
      setError("");
      await archiveProperty(property.id);
      setActiveStatusId(null);
      if (editing?.id === property.id) {
        setOpen(false);
        setEditing(null);
      }
      setNotice("Le bien a été archivé avec succès.");
      await loadProperties(false);
    } catch (archiveError) {
      setError(
        apiErrorMessage(
          archiveError,
          "Impossible d'archiver le bien.",
        ),
      );
    } finally {
      setArchivingId(null);
    }
  }

  /* ---------- UI ---------- */

  return (
    <div className="min-h-[calc(100vh-73px)] bg-[#F6F7EC] px-4 pb-8 pt-4 text-[#122954] md:px-[22px]">
      <div className="mb-4 flex items-start justify-between gap-3">
        <div>
          <h1 className="text-[20px] leading-tight font-bold text-black">
            Biens immobiliers
          </h1>

          <p className="mt-[3px] text-[8px] text-[#333]">
            Catalogue des biens et suivi de leur statut.
          </p>
        </div>

        <span className="rounded-full bg-[#122954] px-[24px] py-[7px] text-[10px] font-medium text-white">
          Manager
        </span>
      </div>

      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <div
          className="flex flex-wrap gap-2"
          role="group"
          aria-label="Filtrer par statut"
        >
          {STATUSES.map((status) => {
            const active = filter === status;

            return (
              <button
                key={status}
                type="button"
                aria-pressed={active}
                onClick={() => setFilter(active ? null : status)}
                className={`cursor-pointer rounded-full px-[12px] py-[3px] text-[7px] font-medium transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#AD833C] ${STATUS_STYLE[status]} ${
                  active ? "ring-2 ring-[#122954]" : ""
                }`}
              >
                {status} · {counts[status]}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={openCreateForm}
          className="flex h-[28px] cursor-pointer items-center gap-1 rounded-full bg-[#122954] px-[16px] text-[9px] font-medium text-white hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#AD833C]"
        >
          <Plus size={12} />
          Ajouter un bien
        </button>
      </div>

      {notice && (
        <p className="mb-3 text-xs font-medium text-green-600">
          {notice}
        </p>
      )}

      {error && !open && (
        <div className="mb-3 flex items-center justify-between rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
          <span>{error}</span>
          <button
            type="button"
            onClick={() => setError("")}
            aria-label="Fermer le message"
          >
            <X size={14} />
          </button>
        </div>
      )}

      <section className="min-h-[430px] overflow-x-auto rounded-[8px] bg-[#F6F7EC] shadow-[0_1px_5px_rgba(0,0,0,0.12)]">
        <table className="w-full min-w-[820px] border-collapse text-[8px]">
          <thead>
            <tr className="text-left text-[#555]">
              <th className="h-[30px] pl-3 font-normal">Réf.</th>
              <th className="font-normal">Type</th>
              <th className="font-normal">Zone</th>
              <th className="font-normal">Transaction</th>
              <th className="font-normal">Prix</th>
              <th className="font-normal">Agent</th>
              <th className="font-normal">Statut</th>
              <th className="pr-3 text-right font-normal">Actions</th>
            </tr>
          </thead>

          <tbody>
            {loading && (
              <tr>
                <td colSpan={8} className="h-[45px] pl-3 text-[#555]">
                  Chargement des biens...
                </td>
              </tr>
            )}

            {!loading &&
              rows.map((property, index) => (
                <tr
                  key={property.id}
                  className={index % 2 === 1 ? "bg-[#EFF0E4]" : ""}
                >
                  <td className="h-[45px] pl-3 font-bold text-[#122954]">
                    <span className="block">{property.reference}</span>
                    {property.photoCount > 0 && (
                      <span className="text-[7px] font-normal text-[#687995]">
                        {property.photoCount} photo(s)
                      </span>
                    )}
                  </td>

                  <td className="text-[#333]">{property.type}</td>

                  <td className="text-[#333]">
                    {formatLocation(property)}
                  </td>

                  <td className="text-[#333]">
                    {property.transaction}
                  </td>

                  <td className="text-[#333]">
                    {formatPrice(
                      property.price,
                      property.transactionCode,
                    )}
                  </td>

                  <td className="text-[#333]">
                    {property.agent ?? "—"}
                  </td>

                  <td className="relative">
                    <button
                      type="button"
                      disabled={updatingStatus}
                      onClick={() =>
                        setActiveStatusId(
                          activeStatusId === property.id
                            ? null
                            : property.id,
                        )
                      }
                      className={`cursor-pointer rounded-full px-[10px] py-[3px] text-[7px] ${STATUS_STYLE[property.status]} disabled:opacity-60`}
                    >
                      {property.status} ▾
                    </button>

                    {activeStatusId === property.id && (
                      <div className="absolute right-0 top-full z-30 mt-1 flex min-w-[140px] flex-col gap-1 rounded-lg border border-gray-200 bg-white p-2 shadow-lg">
                        {PROPERTY_STATUS_OPTIONS.map((option) => (
                          <button
                            key={option.value}
                            type="button"
                            disabled={
                              updatingStatus ||
                              option.value === property.statusCode
                            }
                            onClick={() =>
                              void handleStatusChange(
                                property.id,
                                option.value,
                              )
                            }
                            className={`rounded-full px-3 py-2 text-left text-[9px] hover:opacity-80 disabled:cursor-not-allowed disabled:opacity-50 ${
                              STATUS_STYLE[option.label]
                            }`}
                          >
                            {option.label}
                          </button>
                        ))}
                      </div>
                    )}
                  </td>

                  <td className="pr-3 text-right">
                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => openEditForm(property)}
                        className="text-[#8A713D] hover:text-[#122954]"
                        title="Modifier le bien"
                        aria-label={`Modifier ${property.reference}`}
                      >
                        <Pencil size={14} />
                      </button>

                      {property.statusCode !== "archived" && (
                        <button
                          type="button"
                          disabled={archivingId === property.id}
                          onClick={() => void handleArchive(property)}
                          className="text-red-500 hover:text-red-700 disabled:opacity-50"
                          title="Archiver le bien"
                          aria-label={`Archiver ${property.reference}`}
                        >
                          <Archive size={14} />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}

            {!loading && rows.length === 0 && (
              <tr>
                <td colSpan={8} className="h-[45px] pl-3 text-[#555]">
                  Aucun bien pour ce statut.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </section>

      {/* Add / edit modal */}

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          onClick={() => setOpen(false)}
        >
          <form
            role="dialog"
            aria-modal="true"
            aria-label={
              editing ? "Modifier un bien" : "Ajouter un bien"
            }
            onClick={(event) => event.stopPropagation()}
            onSubmit={handleSubmit}
            className="max-h-[92vh] w-full max-w-[560px] overflow-y-auto rounded-xl bg-white p-5 shadow-xl"
          >
            <h2 className="mb-4 text-[16px] font-bold text-[#142D56]">
              {editing ? "Modifier un bien" : "Ajouter un bien"}
            </h2>

            {editing && (
              <p className="mb-3 text-[10px] text-[#687995]">
                Agent responsable : {editing.agent ?? "—"} ·{" "}
                {editing.photoCount} photo(s)
              </p>
            )}

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className={labelClass} htmlFor="reference">
                  Référence
                </label>
                <input
                  id="reference"
                  name="reference"
                  required
                  value={form.reference}
                  onChange={handleChange}
                  placeholder="BI-1050"
                  className={fieldClass}
                />
                {fieldError(formErrors, "reference") && (
                  <p className="mt-1 text-[10px] text-red-600">
                    {fieldError(formErrors, "reference")}
                  </p>
                )}
              </div>

              <div>
                <label className={labelClass} htmlFor="propertyType">
                  Type
                </label>
                <select
                  id="propertyType"
                  name="propertyType"
                  value={form.propertyType}
                  onChange={handleChange}
                  className={fieldClass}
                >
                  {PROPERTY_TYPE_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
                {fieldError(formErrors, "property_type") && (
                  <p className="mt-1 text-[10px] text-red-600">
                    {fieldError(formErrors, "property_type")}
                  </p>
                )}
              </div>

              <div>
                <label className={labelClass} htmlFor="transactionType">
                  Transaction
                </label>
                <select
                  id="transactionType"
                  name="transactionType"
                  value={form.transactionType}
                  onChange={handleChange}
                  className={fieldClass}
                >
                  {TRANSACTION_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
                {fieldError(formErrors, "transaction_type") && (
                  <p className="mt-1 text-[10px] text-red-600">
                    {fieldError(formErrors, "transaction_type")}
                  </p>
                )}
              </div>

              <div>
                <label className={labelClass} htmlFor="price">
                  Prix
                </label>
                <input
                  id="price"
                  name="price"
                  type="number"
                  min="1"
                  step="0.01"
                  required
                  value={form.price}
                  onChange={handleChange}
                  placeholder="28500000"
                  className={fieldClass}
                />
                {fieldError(formErrors, "price") && (
                  <p className="mt-1 text-[10px] text-red-600">
                    {fieldError(formErrors, "price")}
                  </p>
                )}
              </div>

              <div>
                <label className={labelClass} htmlFor="address">
                  Adresse
                </label>
                <input
                  id="address"
                  name="address"
                  required
                  value={form.address}
                  onChange={handleChange}
                  placeholder="12 rue Didouche"
                  className={fieldClass}
                />
                {fieldError(formErrors, "address") && (
                  <p className="mt-1 text-[10px] text-red-600">
                    {fieldError(formErrors, "address")}
                  </p>
                )}
              </div>

              <div>
                <label className={labelClass} htmlFor="city">
                  Ville
                </label>
                <input
                  id="city"
                  name="city"
                  required
                  value={form.city}
                  onChange={handleChange}
                  placeholder="Alger"
                  className={fieldClass}
                />
                {fieldError(formErrors, "city") && (
                  <p className="mt-1 text-[10px] text-red-600">
                    {fieldError(formErrors, "city")}
                  </p>
                )}
              </div>

              <div>
                <label className={labelClass} htmlFor="zone">
                  Zone
                </label>
                <input
                  id="zone"
                  name="zone"
                  value={form.zone}
                  onChange={handleChange}
                  placeholder="Hydra"
                  className={fieldClass}
                />
                {fieldError(formErrors, "zone") && (
                  <p className="mt-1 text-[10px] text-red-600">
                    {fieldError(formErrors, "zone")}
                  </p>
                )}
              </div>

              <div>
                <label className={labelClass} htmlFor="status">
                  Statut
                </label>
                <select
                  id="status"
                  name="status"
                  value={form.status}
                  onChange={handleChange}
                  className={fieldClass}
                >
                  {PROPERTY_STATUS_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
                {fieldError(formErrors, "status") && (
                  <p className="mt-1 text-[10px] text-red-600">
                    {fieldError(formErrors, "status")}
                  </p>
                )}
              </div>

              <div>
                <label className={labelClass} htmlFor="surface">
                  Surface (m²)
                </label>
                <input
                  id="surface"
                  name="surface"
                  type="number"
                  min="0"
                  step="0.01"
                  value={form.surface}
                  onChange={handleChange}
                  className={fieldClass}
                />
                {fieldError(formErrors, "surface") && (
                  <p className="mt-1 text-[10px] text-red-600">
                    {fieldError(formErrors, "surface")}
                  </p>
                )}
              </div>

              <div>
                <label className={labelClass} htmlFor="rooms">
                  Pièces
                </label>
                <input
                  id="rooms"
                  name="rooms"
                  type="number"
                  min="0"
                  step="1"
                  value={form.rooms}
                  onChange={handleChange}
                  className={fieldClass}
                />
                {fieldError(formErrors, "rooms") && (
                  <p className="mt-1 text-[10px] text-red-600">
                    {fieldError(formErrors, "rooms")}
                  </p>
                )}
              </div>

              <div>
                <label className={labelClass} htmlFor="bedrooms">
                  Chambres
                </label>
                <input
                  id="bedrooms"
                  name="bedrooms"
                  type="number"
                  min="0"
                  step="1"
                  value={form.bedrooms}
                  onChange={handleChange}
                  className={fieldClass}
                />
                {fieldError(formErrors, "bedrooms") && (
                  <p className="mt-1 text-[10px] text-red-600">
                    {fieldError(formErrors, "bedrooms")}
                  </p>
                )}
              </div>
            </div>

            {error && (
              <p className="mt-3 text-xs text-red-600">{error}</p>
            )}

            <div className="mt-5 flex flex-wrap items-center justify-between gap-2">
              <div>
                {editing && editing.statusCode !== "archived" && (
                  <button
                    type="button"
                    disabled={archivingId === editing.id}
                    onClick={() => void handleArchive(editing)}
                    className="flex items-center gap-1 rounded-full border border-red-300 px-3 py-2 text-[10px] text-red-600 hover:bg-red-50 disabled:opacity-50"
                  >
                    <Archive size={12} />
                    Archiver
                  </button>
                )}
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="h-[32px] cursor-pointer rounded-full border border-[#B58A3D] px-4 text-[11px] text-[#142D56] hover:bg-[#F7F2E8]"
                >
                  Annuler
                </button>

                <button
                  type="submit"
                  disabled={saving}
                  className="h-[32px] cursor-pointer rounded-full bg-[#122954] px-5 text-[11px] font-medium text-white hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {saving
                    ? "Enregistrement..."
                    : editing
                      ? "Enregistrer"
                      : "Ajouter"}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
