"use client";

import { useEffect, useState } from "react";
import type { ChangeEvent, FormEvent } from "react";

import type {
  Status,
  Property,
  PropertyForm,
  PropertiesData,
} from "./types";

import {
  getPropertiesData,
  createProperty,
  updatePropertyStatus,
} from "@/lib/api/properties";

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
  type: "",
  zone: "",
  transaction: "Vente",
  price: "",
  agent: "",
  status: "Disponible",
};

const fieldClass =
  "h-[34px] w-full rounded-[6px] border border-[#8D9AB2] bg-white px-2 text-[11px] text-[#142D56] outline-none focus:border-[#B58A3D]";

const labelClass = "mb-[4px] block text-[10px] text-[#687995]";

/* ---------- Page ---------- */

export default function PropertiesPage() {
  const [properties, setProperties] = useState<Property[]>([]);

  const [counts, setCounts] = useState<Record<Status, number>>({
    Disponible: 0,
    Réservé: 0,
    "En négociation": 0,
    Vendu: 0,
    Loué: 0,
    Archivé: 0,
  });

  const [filter, setFilter] = useState<Status | null>(null);

  const [open, setOpen] = useState(false);
  const [form, setForm] = useState<PropertyForm>(EMPTY_FORM);

  const [added, setAdded] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const [activeStatusRef, setActiveStatusRef] = useState<string | null>(null);
  const [updatingStatus, setUpdatingStatus] = useState(false);

  /* ---------- Load properties ---------- */

  useEffect(() => {
    async function loadProperties() {
      try {
        setLoading(true);
        setError("");

        const data: PropertiesData = await getPropertiesData();

        setProperties(data.properties);
        setCounts(data.counts);
      } catch {
        setError("Impossible de charger les biens immobiliers.");
      } finally {
        setLoading(false);
      }
    }

    loadProperties();
  }, []);

  /* ---------- Filter ---------- */

  const rows = filter
    ? properties.filter((p) => p.status === filter)
    : properties;

  /* ---------- Close modal with Escape ---------- */

  useEffect(() => {
    if (!open) return;

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };

    window.addEventListener("keydown", onKey);

    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  /* ---------- Open form ---------- */

  function openForm() {
    setForm(EMPTY_FORM);
    setError("");
    setOpen(true);
  }

  /* ---------- Form change ---------- */

  function handleChange(
    e: ChangeEvent<HTMLInputElement | HTMLSelectElement>
  ) {
    const { name, value } = e.target;

    setForm((prev) => ({
      ...prev,
      [name]: value,
    }));
  }

  /* ---------- Add property ---------- */

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();

    try {
      setSaving(true);
      setError("");

      const data = await createProperty(form);

      setProperties(data.properties);
      setCounts(data.counts);

      setOpen(false);
      setForm(EMPTY_FORM);

      setAdded(true);

      setTimeout(() => setAdded(false), 3000);
    } catch {
      setError("Une erreur est survenue lors de l'ajout du bien.");
    } finally {
      setSaving(false);
    }
  }

  /* ---------- Change property status ---------- */

  async function handleStatusChange(ref: string, status: Status) {
    try {
      setUpdatingStatus(true);
      setError("");

      const data = await updatePropertyStatus(ref, status);

      setProperties(data.properties);
      setCounts(data.counts);
      setActiveStatusRef(null);
    } catch {
      setError("Impossible de modifier le statut.");
    } finally {
      setUpdatingStatus(false);
    }
  }

  /* ---------- UI ---------- */

  return (
    <div className="min-h-[calc(100vh-73px)] bg-[#F6F7EC] px-4 pb-8 pt-4 text-[#122954] md:px-[22px]">

      {/* Heading */}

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

      {/* Filters + add button */}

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
          onClick={openForm}
          className="h-[28px] cursor-pointer rounded-full bg-[#122954] px-[16px] text-[9px] font-medium text-white hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#AD833C]"
        >
          + Ajouter un bien
        </button>

      </div>

      {/* Success message */}

      {added && (
        <p className="mb-3 text-xs font-medium text-green-600">
          Le bien a été ajouté avec succès.
        </p>
      )}

      {/* Error message */}

      {error && !open && (
        <p className="mb-3 text-xs font-medium text-red-600">
          {error}
        </p>
      )}

      {/* Table */}

      <section className="min-h-[430px] overflow-x-auto rounded-[8px] bg-[#F6F7EC] shadow-[0_1px_5px_rgba(0,0,0,0.12)]">

        <table className="w-full min-w-[720px] border-collapse text-[8px]">

          <thead>
            <tr className="text-left text-[#555]">
              <th className="h-[30px] pl-3 font-normal">Réf.</th>
              <th className="font-normal">Type</th>
              <th className="font-normal">Zone</th>
              <th className="font-normal">Transaction</th>
              <th className="font-normal">Prix</th>
              <th className="font-normal">Agent</th>
              <th className="font-normal">Statut</th>
            </tr>
          </thead>

          <tbody>

            {loading && (
              <tr>
                <td colSpan={7} className="h-[45px] pl-3 text-[#555]">
                  Chargement des biens...
                </td>
              </tr>
            )}

            {!loading && rows.map((p, i) => (
              <tr
                key={p.ref}
                className={i % 2 === 1 ? "bg-[#EFF0E4]" : ""}
              >
                <td className="h-[45px] pl-3 font-bold text-[#122954]">
                  {p.ref}
                </td>

                <td className="text-[#333]">{p.type}</td>

                <td className="text-[#333]">{p.zone}</td>

                <td className="text-[#333]">{p.transaction}</td>

                <td className="text-[#333]">{p.price}</td>

                <td className="text-[#333]">{p.agent}</td>

                {/* Editable status */}

                <td className="relative">
                  <button
                    type="button"
                    disabled={updatingStatus}
                    onClick={() =>
                      setActiveStatusRef(
                        activeStatusRef === p.ref ? null : p.ref
                      )
                    }
                    className={`cursor-pointer rounded-full px-[10px] py-[3px] text-[7px] ${STATUS_STYLE[p.status]} disabled:opacity-60`}
                  >
                    {p.status} ▾
                  </button>

                  {activeStatusRef === p.ref && (
                    <div className="absolute right-0 top-full z-30 mt-1 flex min-w-[130px] flex-col gap-1 rounded-lg border border-gray-200 bg-white p-2 shadow-lg">

                      {STATUSES.map((status) => (
                        <button
                          key={status}
                          type="button"
                          disabled={updatingStatus || status === p.status}
                          onClick={() =>
                            handleStatusChange(p.ref, status)
                          }
                          className={`rounded-full px-3 py-2 text-left text-[9px] ${STATUS_STYLE[status]} hover:opacity-80 disabled:cursor-not-allowed disabled:opacity-50`}
                        >
                          {status}
                        </button>
                      ))}

                    </div>
                  )}
                </td>
              </tr>
            ))}

            {!loading && rows.length === 0 && (
              <tr>
                <td colSpan={7} className="h-[45px] pl-3 text-[#555]">
                  Aucun bien pour ce statut.
                </td>
              </tr>
            )}

          </tbody>

        </table>

      </section>

      {/* Add-property modal */}

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          onClick={() => setOpen(false)}
        >
          <form
            role="dialog"
            aria-modal="true"
            aria-label="Ajouter un bien"
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleSubmit}
            className="w-full max-w-[460px] rounded-xl bg-white p-5 shadow-xl"
          >
            <h2 className="mb-4 text-[16px] font-bold text-[#142D56]">
              Ajouter un bien
            </h2>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">

              <div>
                <label className={labelClass} htmlFor="type">
                  Type
                </label>

                <input
                  id="type"
                  name="type"
                  required
                  value={form.type}
                  onChange={handleChange}
                  placeholder="Appartement F3"
                  className={fieldClass}
                />
              </div>

              <div>
                <label className={labelClass} htmlFor="zone">
                  Zone
                </label>

                <input
                  id="zone"
                  name="zone"
                  required
                  value={form.zone}
                  onChange={handleChange}
                  placeholder="Hydra, Alger"
                  className={fieldClass}
                />
              </div>

              <div>
                <label className={labelClass} htmlFor="transaction">
                  Transaction
                </label>

                <select
                  id="transaction"
                  name="transaction"
                  value={form.transaction}
                  onChange={handleChange}
                  className={fieldClass}
                >
                  <option value="Vente">Vente</option>
                  <option value="Location">Location</option>
                </select>
              </div>

              <div>
                <label className={labelClass} htmlFor="price">
                  Prix
                </label>

                <input
                  id="price"
                  name="price"
                  required
                  value={form.price}
                  onChange={handleChange}
                  placeholder="28 500 000 DA"
                  className={fieldClass}
                />
              </div>

              <div>
                <label className={labelClass} htmlFor="agent">
                  Agent
                </label>

                <input
                  id="agent"
                  name="agent"
                  required
                  value={form.agent}
                  onChange={handleChange}
                  placeholder="Nom de l'agent"
                  className={fieldClass}
                />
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
                  {STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>

            </div>

            {error && (
              <p className="mt-3 text-xs text-red-600">
                {error}
              </p>
            )}

            <div className="mt-5 flex justify-end gap-2">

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
                {saving ? "Ajout..." : "Ajouter"}
              </button>

            </div>

          </form>
        </div>
      )}

    </div>
  );
}