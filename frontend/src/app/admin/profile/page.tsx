"use client";

import { useEffect, useRef, useState } from "react";
import { Upload } from "lucide-react";

import {
  getAgencyProfile,
  saveAgencyProfile,
} from "@/lib/api/profile";

import type { AgencyProfile } from "./types";

export default function AgencyProfilePage() {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [logo, setLogo] = useState<string | null>(null);

  const [form, setForm] = useState<AgencyProfile>({
    name: "",
    address: "",
    phone: "",
    email: "",
    legalInfo: "",
    professionalInfo: "",
    language: "Français",
    logo: null,
  });

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");

  // Load agency profile
  useEffect(() => {
    async function loadProfile() {
      try {
        const data = await getAgencyProfile();

        setForm(data);
        setLogo(data.logo);
      } catch {
        setError("Impossible de charger les informations.");
      } finally {
        setLoading(false);
      }
    }

    loadProfile();
  }, []);

  // Handle form changes
  function handleChange(
    e: React.ChangeEvent<
      HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement
    >
  ) {
    const { name, value } = e.target;

    setForm((prev) => ({
      ...prev,
      [name]: value,
    }));

    setSaved(false);
  }

  // Handle logo upload
  function handleLogoChange(
    e: React.ChangeEvent<HTMLInputElement>
  ) {
    const file = e.target.files?.[0];

    if (!file) return;

    if (!file.type.startsWith("image/")) {
      setError("Veuillez sélectionner une image valide.");
      return;
    }

    if (file.size > 2 * 1024 * 1024) {
      setError("L'image ne doit pas dépasser 2 Mo.");
      return;
    }

    const reader = new FileReader();

    reader.onload = () => {
      const image = reader.result as string;

      setLogo(image);
      setForm((prev) => ({
        ...prev,
        logo: image,
      }));

      setSaved(false);
      setError("");
    };

    reader.onerror = () => {
      setError("Impossible de lire cette image.");
    };

    reader.readAsDataURL(file);
  }

  // Save profile
  async function handleSubmit(
    e: React.FormEvent<HTMLFormElement>
  ) {
    e.preventDefault();

    setSaving(true);
    setSaved(false);
    setError("");

    try {
      const dataToSave = {
        ...form,
        logo,
      };

      const result = await saveAgencyProfile(dataToSave);

      setForm(result);
      setLogo(result.logo);
      setSaved(true);
    } catch {
      setError("Une erreur est survenue lors de l'enregistrement.");
    } finally {
      setSaving(false);
    }
  }

  const inputClass =
    "h-[38px] w-full rounded-[6px] border border-[#8D9AB2] bg-white px-2 text-[10px] text-[#142D56] outline-none placeholder:text-[#71809A] focus:border-[#B58A3D]";

  const labelClass =
    "mb-[5px] block text-[9px] text-[#687995]";

  if (loading) {
    return (
      <div className="flex min-h-[calc(100vh-72px)] items-center justify-center bg-[#F7F7ED]">
        <p className="text-sm text-[#142D56]">
          Chargement du profil...
        </p>
      </div>
    );
  }

  return (
    <div className="min-h-[calc(100vh-72px)] bg-[#F7F7ED] px-5 pb-10 pt-5 md:px-5">

      {/* Page heading */}

      <div className="mb-4 flex items-start justify-between">

        <div>
          <h1 className="text-[22px] font-bold leading-tight text-[#142D56]">
            Profil de l’agence
          </h1>

          <p className="mt-1 text-[9px] text-[#687995]">
            Informations générales, logo et coordonnées
          </p>
        </div>

        <button
          type="submit"
          form="agency-profile-form"
          disabled={saving}
          className="mt-1 h-[29px] rounded-full bg-[#B58A3D] px-4 text-[9px] font-medium text-[#142D56] transition hover:bg-[#A77C32] disabled:cursor-not-allowed disabled:opacity-60"
        >
          {saving ? "Enregistrement..." : "Enregistrer"}
        </button>

      </div>

      {/* Main form card */}

      <form
        id="agency-profile-form"
        onSubmit={handleSubmit}
        className="rounded-xl bg-white p-4 shadow-[0_2px_7px_rgba(0,0,0,0.10)] md:p-[13px]"
      >

        {/* Logo section */}

        <div className="mb-3 flex items-center gap-[10px]">

          <div className="flex h-[62px] w-[62px] shrink-0 items-center justify-center overflow-hidden rounded-lg border border-dashed border-[#B58A3D] bg-white">

            {logo ? (
              <img
                src={logo}
                alt="Logo de l'agence"
                className="h-full w-full object-contain"
              />
            ) : (
              <span className="text-[9px] text-[#687995]">
                Logo
              </span>
            )}

          </div>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="flex h-[30px] items-center gap-1 rounded-full border border-[#B58A3D] px-3 text-[9px] text-[#142D56] transition hover:bg-[#F7F2E8]"
          >
            <Upload size={11} />
            Ajouter ou modifier le logo
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handleLogoChange}
            className="hidden"
          />

        </div>

        {/* Form fields */}

        <div className="grid grid-cols-1 gap-x-[10px] gap-y-[10px] md:grid-cols-2">

          {/* Agency name */}

          <div>
            <label className={labelClass}>
              Nom de l&apos;agence
            </label>

            <input
              type="text"
              name="name"
              value={form.name}
              onChange={handleChange}
              placeholder="[Nom de l'agence]"
              className={inputClass}
            />
          </div>

          {/* Address */}

          <div>
            <label className={labelClass}>
              Adresse
            </label>

            <input
              type="text"
              name="address"
              value={form.address}
              onChange={handleChange}
              placeholder="[Adresse]"
              className={inputClass}
            />
          </div>

          {/* Phone */}

          <div>
            <label className={labelClass}>
              Numéro de téléphone
            </label>

            <input
              type="tel"
              name="phone"
              value={form.phone}
              onChange={handleChange}
              placeholder="[Téléphone]"
              className={inputClass}
            />
          </div>

          {/* Email */}

          <div>
            <label className={labelClass}>
              Adresse e-mail
            </label>

            <input
              type="email"
              name="email"
              value={form.email}
              onChange={handleChange}
              placeholder="[E-mail]"
              className={inputClass}
            />
          </div>

          {/* Legal information */}

          <div>
            <label className={labelClass}>
              Informations légales
            </label>

            <input
              type="text"
              name="legalInfo"
              value={form.legalInfo}
              onChange={handleChange}
              placeholder="[Informations légales]"
              className={inputClass}
            />
          </div>

          {/* Professional information */}

          <div>
            <label className={labelClass}>
              Informations professionnelles
            </label>

            <input
              type="text"
              name="professionalInfo"
              value={form.professionalInfo}
              onChange={handleChange}
              placeholder="[Informations professionnelles]"
              className={inputClass}
            />
          </div>

          {/* Language */}

          <div>
            <label className={labelClass}>
              Langue par défaut
            </label>

            <select
              name="language"
              value={form.language}
              onChange={handleChange}
              className={inputClass}
            >
              <option value="Français">Français</option>
              <option value="العربية">العربية</option>
              <option value="English">English</option>
            </select>
          </div>

        </div>

        {/* Success message */}

        {saved && (
          <p className="mt-4 text-xs font-medium text-green-600">
            Les informations ont été enregistrées avec succès.
          </p>
        )}

        {/* Error message */}

        {error && (
          <p className="mt-4 text-xs font-medium text-red-600">
            {error}
          </p>
        )}

      </form>

    </div>
  );
}
