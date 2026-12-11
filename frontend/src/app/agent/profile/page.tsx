"use client";

import { useEffect, useRef, useState } from "react";
import { Playfair_Display } from "next/font/google";
import { Camera, Check, Pencil, X } from "lucide-react";
import { getProfile, updateProfile, uploadAvatar } from "@/lib/api/agent-profile";
import type { AgentProfile, UpdateProfilePayload } from "./types";

const serif = Playfair_Display({ subsets: ["latin"], weight: ["500", "600", "700"] });

const NAVY = "#122954";
const GOLD = "#AD833C";
const CREAM = "#FBF4EA";
const GOLD_LIGHT = "#E8C56E";
const FIELD_BG = "#F2F2F8";

type FormState = UpdateProfilePayload;

const SWOOSH =
  "M246.1 -2 L227 11 L210.4 24.1 L196.2 37.1 L184.2 50.2 L174 63.2 L165.4 76.3 L158.3 89.3 L152.2 102.3 L147 115.4 L142.4 128.4 L138.1 141.5 L133.9 154.5 L129.5 167.6 L124.6 180.6 L119 193.7 L112.3 206.7 L104.4 219.7 L94.9 232.8 L83.6 245.8 L70.2 258.9 L54.3 271.9 L35.8 285 L14.2 298 L15.2 298 L38.4 285 L58.6 271.9 L76 258.9 L90.9 245.8 L103.5 232.8 L114.2 219.7 L123.2 206.7 L130.7 193.7 L136.9 180.6 L142.2 167.6 L146.9 154.5 L151.1 141.5 L155.1 128.4 L159.2 115.4 L163.8 102.3 L169 89.3 L175.1 76.3 L182.4 63.2 L191.2 50.2 L201.8 37.1 L214.5 24.1 L229.4 11 L247.1 -2 Z";

const P = {
  person: "M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z",
  group: "M16 11c1.66 0 2.99-1.34 2.99-3S17.66 5 16 5c-1.66 0-3 1.34-3 3s1.34 3 3 3zm-8 0c1.66 0 2.99-1.34 2.99-3S9.66 5 8 5C6.34 5 5 6.34 5 8s1.34 3 3 3zm0 2c-2.33 0-7 1.17-7 3.5V19h14v-2.5c0-2.33-4.67-3.5-7-3.5zm8 0c-.29 0-.62.02-.97.05 1.16.84 1.97 1.97 1.97 3.45V19h6v-2.5c0-2.33-4.67-3.5-7-3.5z",
  mail: "M20 4H4c-1.1 0-1.99.9-1.99 2L2 18c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2zm0 4l-8 5-8-5V6l8 5 8-5v2z",
  phone: "M6.62 10.79c1.44 2.83 3.76 5.14 6.59 6.59l2.2-2.2c.27-.27.67-.36 1.02-.24 1.12.37 2.33.57 3.57.57.55 0 1 .45 1 1V20c0 .55-.45 1-1 1-9.39 0-17-7.61-17-17 0-.55.45-1 1-1h3.5c.55 0 1 .45 1 1 0 1.25.2 2.45.57 3.57.11.35.03.74-.25 1.02l-2.2 2.2z",
  pin: "M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5a2.5 2.5 0 0 1 0-5 2.5 2.5 0 0 1 0 5z",
  work: "M20 6h-4V4c0-1.11-.89-2-2-2h-4c-1.11 0-2 .89-2 2v2H4c-1.11 0-1.99.89-1.99 2L2 19c0 1.11.89 2 2 2h16c1.11 0 2-.89 2-2V8c0-1.11-.89-2-2-2zm-6 0h-4V4h4v2z",
  calendar: "M19 4h-1V2h-2v2H8V2H6v2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2z M7 11h3v3H7z M11 11h3v3h-3z M15 11h3v3h-3z M7 15h3v3H7z M11 15h3v3h-3z",
  doc: "M14 2H6c-1.1 0-1.99.9-1.99 2L4 20c0 1.1.89 2 1.99 2H18c1.1 0 2-.9 2-2V8l-6-6zm2 16H8v-2h8v2zm0-4H8v-2h8v2zm-3-5V3.5L18.5 9H13z",
  badge: "M20 7h-5V4c0-1.1-.9-2-2-2h-2c-1.1 0-2 .9-2 2v3H4c-1.1 0-2 .9-2 2v11c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V9c0-1.1-.9-2-2-2zM9 12c.83 0 1.5.67 1.5 1.5S9.83 15 9 15s-1.5-.67-1.5-1.5S8.17 12 9 12zm3 6H6v-.75c0-1 2-1.5 3-1.5s3 .5 3 1.5V18zm1-9h-2V4h2v5zm5 7.5h-4V15h4v1.5zm0-3h-4V12h4v1.5z",
  shield: "M12 1L3 5v6c0 5.55 3.84 10.74 9 12 5.16-1.26 9-6.45 9-12V5l-9-4zm-2 16l-4-4 1.41-1.41L10 14.17l6.59-6.59L18 9l-8 8z",
};

function Icon({ d, className = "size-5", color = NAVY, evenodd }: { d: string; className?: string; color?: string; evenodd?: boolean }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill={color} aria-hidden>
      <path d={d} fillRule={evenodd ? "evenodd" : "nonzero"} />
    </svg>
  );
}

export default function AgentProfilePage() {
  const [profile, setProfile] = useState<AgentProfile | null>(null);
  const [form, setForm] = useState<FormState | null>(null);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    getProfile().then(setProfile).catch((e: Error) => setError(e.message));
  }, []);

  const startEdit = () => {
    if (!profile) return;
    setForm({
      fullName: profile.fullName,
      email: profile.email,
      phone: profile.phone,
      address: profile.address,
      bio: profile.bio,
    });
    setError(null);
    setEditing(true);
  };

  const cancelEdit = () => {
    setEditing(false);
    setError(null);
  };

  const save = async () => {
    if (!form) return;
    setSaving(true);
    setError(null);
    try {
      setProfile(await updateProfile(form));
      setEditing(false);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const onPickAvatar = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setError(null);
    try {
      setProfile(await uploadAvatar(file));
    } catch (err) {
      setError((err as Error).message);
    }
  };

  if (!profile) {
    return (
      <div className="min-h-screen p-5" style={{ background: CREAM }}>
        <div className="mx-auto h-48 max-w-5xl animate-pulse rounded-3xl bg-black/10" />
        {error && <p className="mx-auto mt-3 max-w-5xl text-sm text-red-600">{error}</p>}
      </div>
    );
  }

  const isActive = profile.status === "active";
  const joined = new Date(profile.joinedAt).toLocaleDateString("fr-FR");

  return (
    <div className="min-h-screen px-4 py-4 md:px-5" style={{ background: CREAM }}>
      <div className="mx-auto max-w-5xl">

        {/* Bannière */}
        <section className="relative mb-16 rounded-3xl shadow-lg" style={{ background: NAVY }}>
          <div className="relative overflow-hidden rounded-3xl">
            <div className="pointer-events-none absolute inset-y-0 right-0 hidden w-[58%] md:block">
              <div
                className="absolute inset-0 bg-cover bg-right"
                style={{
                  backgroundImage: "url(/images/house-banner.jpg)",
                  WebkitMaskImage: "linear-gradient(90deg, transparent 0%, #000 14%)",
                  maskImage: "linear-gradient(90deg, transparent 0%, #000 14%)",
                }}
              />
              <svg className="absolute inset-0 h-full w-full" viewBox="0 0 560 298" preserveAspectRatio="xMaxYMid slice" aria-hidden>
                <defs>
                  <linearGradient id="goldSwoosh" x1="0" y1="1" x2="0" y2="0">
                    <stop offset="0%" stopColor="#C99A45" />
                    <stop offset="45%" stopColor={GOLD_LIGHT} />
                    <stop offset="100%" stopColor="#B88A3E" />
                  </linearGradient>
                </defs>
                <path d={SWOOSH} fill="url(#goldSwoosh)" />
              </svg>
            </div>

            <div className="relative flex min-h-[230px] flex-col gap-4 p-5 pb-28 md:flex-row md:gap-0 md:p-6 md:pb-6">
              <div className="flex w-40 shrink-0 items-start justify-center md:w-44">
                <Logo />
              </div>

              <div className="ml-1 mt-2 hidden h-20 w-px self-start bg-white/60 md:block" />

              <div className="md:ml-7 md:mt-7">
                <h1 className={`${serif.className} text-3xl font-semibold text-white`}>
                  {profile.fullName}
                </h1>
                <div className="mt-1.5 flex items-center gap-3">
                  <p className={`${serif.className} text-lg font-medium`} style={{ color: GOLD_LIGHT }}>
                    {profile.role}
                  </p>
                  <span className="hidden h-px w-10 md:block" style={{ background: GOLD_LIGHT }} />
                </div>

                <div className="mt-7 flex flex-wrap gap-2.5 md:mt-10">
                  <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium ${isActive ? "bg-green-200 text-green-900" : "bg-gray-300 text-gray-700"}`}>
                    <span className={`flex size-3.5 items-center justify-center rounded-full text-white ${isActive ? "bg-green-700" : "bg-gray-500"}`}>
                      <Check className="size-2.5" strokeWidth={3.5} />
                    </span>
                    {isActive ? "Compte actif" : "Compte inactif"}
                  </span>
                  <span className="rounded-full px-5 py-1.5 text-xs font-medium" style={{ background: "#F4C95D", color: NAVY }}>
                    Agent
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Avatar */}
          <div className="absolute -bottom-10 left-5 md:left-7">
            <div className="relative">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={profile.avatarUrl}
                alt=""
                className="size-28 rounded-full border-[5px] object-cover shadow-xl md:size-36"
                style={{ borderColor: GOLD_LIGHT, background: "#ddd" }}
              />
              {isActive && (
                <span className="absolute right-2 top-0 flex size-7 items-center justify-center rounded-full border-2 border-white bg-green-500 text-white shadow">
                  <Check className="size-4" strokeWidth={3} />
                </span>
              )}
              {editing && (
                <>
                  <button
                    onClick={() => fileRef.current?.click()}
                    className="absolute bottom-2 right-2 flex size-8 items-center justify-center rounded-full text-white shadow-md"
                    style={{ background: GOLD }}
                    aria-label="Changer la photo"
                  >
                    <Camera className="size-3.5" />
                  </button>
                  <input ref={fileRef} type="file" accept="image/jpeg,image/png" hidden onChange={onPickAvatar} />
                </>
              )}
            </div>
          </div>

          {!editing && (
            <button
              onClick={startEdit}
              className="absolute -bottom-1 right-4 inline-flex items-center gap-1.5 rounded-lg border border-black/40 px-4 py-2.5 text-xs font-semibold shadow-lg transition hover:brightness-95"
              style={{ background: "linear-gradient(180deg, #F1CB75 0%, #DDA94A 100%)", color: NAVY }}
            >
              <Pencil className="size-3.5" />
              Modifier le profil
            </button>
          )}
        </section>

        {error && (
          <p className="mb-3 rounded-lg bg-red-50 px-4 py-2.5 text-sm text-red-700">{error}</p>
        )}

        {/* Informations personnelles */}
        <section className="mb-4 rounded-2xl bg-white p-5 shadow-md md:p-6">
          <SectionHeader
            icon={<Icon d={P.person} className="size-7" />}
            title="Informations personnelles"
            subtitle="Gérez vos coordonnées et vos informations professionnelles."
          />

          <div className="mt-5 grid gap-3 md:grid-cols-2">
            <Field icon={<Icon d={P.group} />} label="Nom complet" value={profile.fullName} editing={editing}
              input={form && <TextInput value={form.fullName} onChange={(v) => setForm({ ...form, fullName: v })} />} />
            <Field icon={<Icon d={P.mail} />} label="Adresse e-mail" value={profile.email} editing={editing}
              input={form && <TextInput type="email" value={form.email} onChange={(v) => setForm({ ...form, email: v })} />} />
            <Field icon={<Icon d={P.phone} />} label="Téléphone" value={profile.phone} editing={editing}
              input={form && <TextInput type="tel" value={form.phone} onChange={(v) => setForm({ ...form, phone: v })} />} />
            <Field icon={<Icon d={P.pin} />} label="Adresse" value={profile.address} editing={editing}
              input={form && <TextInput value={form.address} onChange={(v) => setForm({ ...form, address: v })} />} />
            <Field icon={<Icon d={P.work} />} label="Fonction" value={profile.role} />
            <Field icon={<Icon d={P.calendar} evenodd />} label="Date d'inscription" value={joined} />
          </div>

          <div className="mt-5 border-t border-black/5 pt-4">
            <div className="mb-2.5 flex items-center gap-2.5">
              <Icon d={P.doc} className="size-5" />
              <h3 className="text-sm font-semibold" style={{ color: NAVY }}>À propos de moi</h3>
            </div>
            {editing && form ? (
              <textarea
                value={form.bio}
                onChange={(e) => setForm({ ...form, bio: e.target.value })}
                rows={3}
                className="w-full rounded-lg border border-black/10 px-4 py-3 text-sm text-slate-800 outline-none focus:ring-2"
                style={{ background: FIELD_BG, ["--tw-ring-color" as string]: GOLD }}
              />
            ) : (
              <p className="rounded-lg px-4 py-3 text-sm text-slate-800" style={{ background: FIELD_BG }}>
                {profile.bio}
              </p>
            )}
          </div>

          {editing && (
            <div className="mt-5 flex justify-end gap-2.5">
              <button onClick={cancelEdit} disabled={saving}
                className="inline-flex items-center gap-1.5 rounded-lg border border-black/15 px-4 py-2 text-xs font-medium text-slate-700">
                <X className="size-3.5" /> Annuler
              </button>
              <button onClick={save} disabled={saving}
                className="inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold text-white disabled:opacity-60"
                style={{ background: NAVY }}>
                <Check className="size-3.5" />
                {saving ? "Enregistrement…" : "Enregistrer"}
              </button>
            </div>
          )}
        </section>

        {/* Informations du compte */}
        <section className="relative overflow-hidden rounded-2xl bg-white p-5 shadow-md md:p-6">
          <svg viewBox="0 0 200 110" className="pointer-events-none absolute right-5 top-5 hidden h-16 w-auto opacity-[0.14] md:block" fill="none" stroke={GOLD} strokeWidth="3" aria-hidden>
            <path d="M30 95V35l16-8v68M46 95V50l18-10v55M64 95V45l16 8v42M80 95V60l16 8v27" />
            <path d="M40 95V62h12v33" />
            <path d="M14 98h172" strokeWidth="4" />
          </svg>

          <SectionHeader
            icon={<Icon d={P.shield} className="size-7" color="#D9A84E" />}
            title="Informations du compte"
            subtitle="Informations relatives à votre compte professionnel."
          />

          <div className="relative mt-5 grid gap-3 md:mx-2 md:grid-cols-2">
            <div className="flex items-center gap-3 rounded-xl px-4 py-3" style={{ background: FIELD_BG }}>
              <Icon d={P.badge} className="size-6" />
              <div>
                <p className="text-xs text-slate-600">Matricule</p>
                <p className="text-base font-bold" style={{ color: NAVY }}>{profile.matricule}</p>
              </div>
            </div>
            <div className="flex items-center gap-3 rounded-xl px-4 py-3" style={{ background: FIELD_BG }}>
              <span className={`size-2.5 rounded-full ${isActive ? "bg-green-600" : "bg-gray-400"}`} />
              <div>
                <p className="text-xs text-slate-600">État du compte</p>
                <p className={`text-base font-bold ${isActive ? "text-green-700" : "text-gray-500"}`}>
                  {isActive ? "Actif" : "Inactif"}
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Footer */}
        <footer className="mt-7 flex items-center justify-center gap-4 text-xs" style={{ color: NAVY }}>
          <span className="h-px w-16 md:w-32" style={{ background: "#E8B95A" }} />
          <p><strong>IMMO ONE DZ</strong> · Votre espace professionnel immobilier</p>
          <span className="h-px w-16 md:w-32" style={{ background: "#E8B95A" }} />
        </footer>
      </div>
    </div>
  );
}

function Logo() {
  return (
    <div className="flex flex-col items-center">
      <svg viewBox="0 0 200 110" className="h-12 w-auto" fill="none" stroke={GOLD_LIGHT} strokeWidth="3">
        <path d="M30 95V35l16-8v68M46 95V50l18-10v55M64 95V45l16 8v42M80 95V60l16 8v27" />
        <path d="M40 95V62h12v33" />
        <path d="M14 98h172" strokeWidth="4" />
      </svg>
      <p className={`${serif.className} mt-1 text-lg font-semibold tracking-wide text-white`}>
        IMMO ONE DZ
      </p>
      <p className="text-[9px] tracking-[0.35em]" style={{ color: GOLD_LIGHT }}>
        IMMOBILIER
      </p>
    </div>
  );
}

function SectionHeader({ icon, title, subtitle }: { icon: React.ReactNode; title: string; subtitle: string }) {
  return (
    <div className="relative flex items-center gap-3">
      {icon}
      <div>
        <h2 className="text-lg font-bold" style={{ color: NAVY }}>{title}</h2>
        <p className="text-xs text-slate-700">{subtitle}</p>
      </div>
    </div>
  );
}

function Field({ icon, label, value, editing, input }: {
  icon: React.ReactNode;
  label: string;
  value: string;
  editing?: boolean;
  input?: React.ReactNode;
}) {
  return (
    <div className="flex items-center gap-3 rounded-xl px-4 py-3" style={{ background: FIELD_BG }}>
      <span style={{ color: NAVY }}>{icon}</span>
      <div className="min-w-0 flex-1">
        <p className="text-xs text-slate-600">{label}</p>
        {editing && input ? input : (
          <p className={`${serif.className} truncate text-base font-medium`} style={{ color: NAVY }}>
            {value}
          </p>
        )}
      </div>
    </div>
  );
}

function TextInput({ value, onChange, type = "text" }: {
  value: string;
  onChange: (v: string) => void;
  type?: string;
}) {
  return (
    <input
      type={type}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="mt-0.5 w-full rounded-lg border border-black/10 bg-white px-2.5 py-1.5 text-sm text-slate-900 outline-none focus:border-[#AD833C]"
    />
  );
}