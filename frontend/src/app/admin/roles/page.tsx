"use client";

import { useEffect, useState } from "react";

import type { Role, Permission } from "./types";

import {
  getPermissions,
  savePermissions,
} from "@/lib/api/roles";

const ROLES: { key: Role; label: string }[] = [
  { key: "manager", label: "Manager" },
  { key: "agent", label: "Agent" },
];

export default function RolesPermissionsPage() {
  const [permissions, setPermissions] = useState<Permission[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    async function loadPermissions() {
      try {
        setLoading(true);

        const data = await getPermissions();

        setPermissions(data);
      } catch {
        setError("Impossible de charger les permissions.");
      } finally {
        setLoading(false);
      }
    }

    loadPermissions();
  }, []);

  function handleToggle(id: string, role: Role) {
    setPermissions((prev) =>
      prev.map((permission) =>
        permission.id === id
          ? {
              ...permission,
              [role]: !permission[role],
            }
          : permission
      )
    );

    setSaved(false);
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();

    try {
      setSaving(true);
      setSaved(false);
      setError("");

      const updatedPermissions = await savePermissions(permissions);

      setPermissions(updatedPermissions);
      setSaved(true);

      setTimeout(() => {
        setSaved(false);
      }, 3000);
    } catch {
      setError("Une erreur est survenue lors de l'enregistrement.");
    } finally {
      setSaving(false);
    }
  }

  const checkboxClass =
    "relative block size-[14px] cursor-pointer appearance-none rounded-[3px] border-[1.5px] border-[#142D56] bg-white checked:bg-[#142D56] checked:after:absolute checked:after:left-[3.5px] checked:after:top-[1px] checked:after:h-[6.5px] checked:after:w-[3px] checked:after:rotate-45 checked:after:border-b-[1.6px] checked:after:border-r-[1.6px] checked:after:border-white checked:after:content-[''] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B58A3D]";

  return (
    <div className="min-h-[calc(100vh-72px)] bg-[#F7F7ED] px-5 pb-10 pt-5 md:px-5">

      {/* Page heading */}

      <div className="mb-4 flex items-start justify-between">

        <div>
          <h1 className="text-[22px] font-bold leading-tight text-[#142D56]">
            Rôles et permissions
          </h1>

          <p className="mt-1 text-[9px] text-[#687995]">
            Définissez ce que chaque rôle peut faire
          </p>
        </div>

        <button
          type="submit"
          form="roles-permissions-form"
          disabled={loading || saving}
          className="mt-1 h-[29px] rounded-full bg-[#B58A3D] px-4 text-[9px] font-medium text-[#142D56] transition hover:bg-[#A77C32] disabled:cursor-not-allowed disabled:opacity-50"
        >
          {saving ? "Enregistrement..." : "Enregistrer"}
        </button>

      </div>

      {/* Main card */}

      <form
        id="roles-permissions-form"
        onSubmit={handleSubmit}
        className="overflow-x-auto rounded-xl bg-white p-4 shadow-[0_2px_7px_rgba(0,0,0,0.10)] md:p-[13px]"
      >

        <table className="w-full min-w-[560px] border-collapse text-[9px] text-[#142D56]">

          <thead>
            <tr className="bg-[#B58A3D]">

              <th className="h-[24px] rounded-l-[5px] px-[6px] text-left font-normal">
                Permission
              </th>

              {ROLES.map((role, index) => (
                <th
                  key={role.key}
                  className={`h-[24px] w-[120px] text-left font-normal ${
                    index === ROLES.length - 1
                      ? "rounded-r-[5px]"
                      : ""
                  }`}
                >
                  {role.label}
                </th>
              ))}

            </tr>
          </thead>

          <tbody>

            {loading && (
              <tr>
                <td
                  colSpan={3}
                  className="h-[38px] px-[6px] text-[#687995]"
                >
                  Chargement des permissions...
                </td>
              </tr>
            )}

            {!loading && permissions.length === 0 && (
              <tr>
                <td
                  colSpan={3}
                  className="h-[38px] px-[6px] text-[#687995]"
                >
                  Aucune permission disponible.
                </td>
              </tr>
            )}

            {!loading && permissions.map((permission) => (
              <tr key={permission.id}>

                <td className="h-[32px] border-b border-[#E6E6E6] px-[6px]">
                  {permission.label}
                </td>

                {ROLES.map((role) => (
                  <td
                    key={role.key}
                    className="h-[32px] border-b border-[#E6E6E6]"
                  >
                    <input
                      type="checkbox"
                      checked={permission[role.key]}
                      onChange={() =>
                        handleToggle(permission.id, role.key)
                      }
                      aria-label={`${permission.label} – ${role.label}`}
                      className={checkboxClass}
                    />
                  </td>
                ))}

              </tr>
            ))}

          </tbody>

        </table>

        {/* Error message */}

        {error && (
          <p className="mt-4 text-xs font-medium text-red-600">
            {error}
          </p>
        )}

        {/* Success message */}

        {saved && (
          <p className="mt-4 text-xs font-medium text-green-600">
            Les permissions ont été enregistrées avec succès.
          </p>
        )}

      </form>

    </div>
  );
}