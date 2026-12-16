"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

import {
  Eye,
  Lock,
  RefreshCw,
  Search,
  Users,
  X,
} from "lucide-react";

import {
  filterEmployees,
  formatMemberSince,
  getManagerEmployees,
  summarizeEmployees,
} from "@/lib/agents";
import { ROLE_LABEL } from "@/lib/auth/roles";

import type {
  EmployeeStatusFilter,
  ManagerEmployee,
  ManagerEmployeesData,
} from "./types";

const card =
  "rounded-[8px] bg-[#F6F7EC] shadow-[0_1px_5px_rgba(0,0,0,0.12)]";

const filterClass =
  "rounded-md border border-[#D8D5C8] bg-white px-2 py-1 text-sm text-[#122954] outline-none focus:border-[#B58A3D]";

const ROLE_OPTIONS = [
  { value: "all", label: "Tous les rôles" },
  { value: "admin", label: ROLE_LABEL.admin },
  { value: "manager", label: ROLE_LABEL.manager },
  { value: "agent", label: ROLE_LABEL.agent },
] as const;

const STATUS_OPTIONS: ReadonlyArray<{
  value: EmployeeStatusFilter;
  label: string;
}> = [
  { value: "all", label: "Tous les statuts" },
  { value: "active", label: "Actifs" },
  { value: "inactive", label: "Désactivés" },
];

export default function ManagerAgentsPage() {
  const [data, setData] = useState<ManagerEmployeesData | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [query, setQuery] = useState("");
  const [role, setRole] = useState("all");
  const [status, setStatus] = useState<EmployeeStatusFilter>("all");

  const [details, setDetails] = useState<ManagerEmployee | null>(null);
  const [updatedAt, setUpdatedAt] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);

    try {
      const result = await getManagerEmployees();
      setData(result);
      setUpdatedAt(new Date().toLocaleTimeString("fr-FR"));
    } catch (err) {
      setError(
        err instanceof Error && err.message
          ? err.message
          : "Impossible de charger l'équipe de l'agence.",
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const employees = useMemo(() => data?.employees ?? [], [data]);

  const visibleEmployees = useMemo(
    () => filterEmployees(employees, { query, role, status }),
    [employees, query, role, status],
  );

  const summary = useMemo(() => summarizeEmployees(employees), [employees]);

  const cards = [
    {
      label: "Effectif total",
      value: summary.total,
      sub: `${summary.active} compte(s) actif(s)`,
      highlight: true,
    },
    {
      label: "Agents",
      value: summary.agents,
      sub: "comptes agent",
    },
    {
      label: "Managers",
      value: summary.managers,
      sub: "comptes manager",
    },
    {
      label: "Comptes désactivés",
      value: summary.inactive,
      sub: "connexion bloquée",
    },
  ];

  function refresh() {
    if (data) setRefreshing(true);
    else setLoading(true);
    void load();
  }

  return (
    <div className="min-h-[calc(100vh-73px)] bg-[#F6F7EC] px-4 pb-8 pt-4 text-[#122954] md:px-[20px]">
      {/* Heading */}

      <div className="mb-3 flex items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl leading-tight font-bold">
            Équipe de l&apos;agence
          </h1>

          <p className="mt-[3px] text-sm text-[#333]">
            Employés rattachés à votre agence, leur rôle et leur statut de
            connexion.
          </p>
        </div>

        <span className="rounded-full bg-[#122954] px-[22px] py-[6px] text-xs font-medium text-white">
          Manager
        </span>
      </div>

      {/* Consultation seule */}

      {data && !data.canManage && (
        <div className="mb-3 flex items-start gap-2 rounded-[8px] border border-[#E4D9BE] bg-[#FBF7EC] px-3 py-2 text-sm text-[#7A5A1E]">
          <Lock
            size={12}
            className="mt-[1px] shrink-0"
            aria-hidden="true"
          />

          <p>
            Consultation seule : la création, la modification et
            l&apos;activation des comptes employés sont réservées à
            l&apos;administrateur de l&apos;agence.
          </p>
        </div>
      )}

      {/* Loading */}

      {loading && (
        <p className="text-xs text-[#555]" role="status">
          Chargement de l&apos;équipe…
        </p>
      )}

      {/* Error without data */}

      {!loading && error && !data && (
        <div
          className="flex flex-wrap items-center gap-3 text-xs text-red-600"
          role="alert"
        >
          <span>{error}</span>

          <button
            type="button"
            onClick={refresh}
            className="flex cursor-pointer items-center gap-1 rounded-full border border-[#B58A3D] px-3 py-1 text-[#142D56] hover:bg-[#F7F2E8]"
          >
            <RefreshCw size={12} />
            Réessayer
          </button>
        </div>
      )}

      {/* Error while keeping previous data */}

      {!loading && error && data && (
        <div
          className="mb-3 flex flex-wrap items-center gap-3 rounded-[8px] border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-600"
          role="alert"
        >
          <span>{error}</span>

          <button
            type="button"
            onClick={refresh}
            className="flex cursor-pointer items-center gap-1 rounded-full border border-[#B58A3D] px-3 py-1 text-[#142D56] hover:bg-[#F7F2E8]"
          >
            <RefreshCw size={12} />
            Réessayer
          </button>
        </div>
      )}

      {!loading && data && (
        <>
          {/* Statistics cards */}

          <div className="mb-3 grid grid-cols-2 gap-2 md:grid-cols-4">
            {cards.map((summaryCard) => (
              <div
                key={summaryCard.label}
                className={`rounded-[8px] px-3 py-[9px] shadow-[0_1px_5px_rgba(0,0,0,0.12)] ${
                  summaryCard.highlight
                    ? "bg-[#AD833C] text-white"
                    : "bg-[#F6F7EC] text-[#122954]"
                }`}
              >
                <p className="text-xs font-medium">
                  {summaryCard.label}
                </p>

                <p className="mt-[3px] text-2xl leading-none font-bold">
                  {summaryCard.value}
                </p>

                <p className="mt-[6px] text-xs opacity-90">
                  {summaryCard.sub}
                </p>
              </div>
            ))}
          </div>

          {/* Search and filters */}

          <div
            className={`${card} mb-3 flex flex-col gap-2 p-3 md:flex-row md:items-center`}
          >
            <div className="relative flex-1">
              <Search
                size={12}
                className="pointer-events-none absolute left-2 top-1/2 -translate-y-1/2 text-[#687995]"
                aria-hidden="true"
              />

              <input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Rechercher un nom, un identifiant ou un e-mail"
                aria-label="Rechercher un employé"
                className={`${filterClass} w-full pl-7`}
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <label htmlFor="employee-role-filter" className="sr-only">
                Filtrer par rôle
              </label>

              <select
                id="employee-role-filter"
                value={role}
                onChange={(event) => setRole(event.target.value)}
                className={filterClass}
              >
                {ROLE_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>

              <label htmlFor="employee-status-filter" className="sr-only">
                Filtrer par statut
              </label>

              <select
                id="employee-status-filter"
                value={status}
                onChange={(event) =>
                  setStatus(event.target.value as EmployeeStatusFilter)
                }
                className={filterClass}
              >
                {STATUS_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={refresh}
                disabled={refreshing}
                className="flex cursor-pointer items-center gap-1 rounded-md border border-[#142D56] px-2 py-1 text-xs text-[#142D56] hover:bg-[#E8EAF0] disabled:cursor-not-allowed disabled:opacity-50"
              >
                <RefreshCw
                  size={12}
                  className={refreshing ? "animate-spin" : undefined}
                />
                {refreshing ? "Actualisation…" : "Actualiser"}
              </button>
            </div>
          </div>

          {/* Employees table */}

          <section className={`${card} overflow-x-auto p-3`}>
            <table className="w-full min-w-[620px] border-collapse text-sm">
              <thead>
                <tr className="text-left text-xs text-[#555]">
                  <th className="py-1 font-normal">Membre</th>
                  <th className="py-1 font-normal">Rôle</th>
                  <th className="py-1 font-normal">Statut</th>
                  <th className="py-1 font-normal">Depuis le</th>
                  <th className="py-1 pr-1 text-right font-normal">
                    Détails
                  </th>
                </tr>
              </thead>

              <tbody>
                {visibleEmployees.map((employee, index) => (
                  <tr
                    key={employee.id}
                    className={`hover:bg-[#EAEBDD] ${
                      index % 2 === 1 ? "bg-[#EFF0E4]" : ""
                    }`}
                  >
                    <td className="h-[42px] pl-1 align-middle">
                      <button
                        type="button"
                        onClick={() => setDetails(employee)}
                        className="cursor-pointer text-left text-[#142D56] underline decoration-[#B58A3D] underline-offset-2 hover:text-[#AD833C]"
                      >
                        {employee.displayName}
                      </button>

                      <p className="text-xs text-[#687995]">
                        {employee.email || employee.username}
                      </p>
                    </td>

                    <td>
                      <span className="rounded-full bg-[#E8EAF0] px-[10px] py-[3px] text-xs text-[#142D56]">
                        {employee.roleLabel}
                      </span>
                    </td>

                    <td>
                      <span
                        className={`inline-flex items-center rounded-full px-[10px] py-[3px] text-xs ${
                          employee.isActive
                            ? "bg-[#CDEFD0] text-[#2E8B3E]"
                            : "bg-[#F3D6D6] text-[#B03A3A]"
                        }`}
                      >
                        {employee.isActive ? "Actif" : "Désactivé"}
                      </span>
                    </td>

                    <td className="text-[#333]">
                      {formatMemberSince(employee.dateJoined)}
                    </td>

                    <td className="pr-1 text-right">
                      <button
                        type="button"
                        onClick={() => setDetails(employee)}
                        aria-label={`Voir les détails de ${employee.displayName}`}
                        className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-[#142D56] px-2 py-1 text-xs text-[#142D56] hover:bg-[#E8EAF0]"
                      >
                        <Eye size={10} />
                        Voir
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            {visibleEmployees.length === 0 && (
              <div className="flex flex-col items-center gap-2 py-6 text-center text-sm text-[#555]">
                <Users
                  size={20}
                  className="text-[#B58A3D]"
                  aria-hidden="true"
                />

                <p>
                  {employees.length === 0
                    ? "Aucun employé n'est rattaché à votre agence."
                    : "Aucun employé ne correspond à ces critères."}
                </p>
              </div>
            )}
          </section>

          <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-[#687995]">
            <span>
              {visibleEmployees.length} employé(s) affiché(s) sur{" "}
              {employees.length}
            </span>

            {updatedAt && (
              <span>Dernière actualisation : {updatedAt}</span>
            )}
          </div>
        </>
      )}

      {/* Employee details modal */}

      {details && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="employee-details-title"
        >
          <div className="w-full max-w-[440px] rounded-xl bg-[#F6F7EC] p-5 shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <h2
                id="employee-details-title"
                className="text-lg font-bold text-[#142D56]"
              >
                Détails de l&apos;employé
              </h2>

              <button
                type="button"
                onClick={() => setDetails(null)}
                aria-label="Fermer"
                className="cursor-pointer text-[#555] hover:text-red-500"
              >
                <X size={18} />
              </button>
            </div>

            <h3 className="mb-3 text-lg font-bold text-[#AD833C]">
              {details.displayName}
            </h3>

            <dl className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {[
                ["Identifiant", details.username || "—"],
                ["E-mail", details.email || "—"],
                ["Rôle", details.roleLabel],
                ["Statut", details.isActive ? "Actif" : "Désactivé"],
                ["Depuis le", formatMemberSince(details.dateJoined)],
                [
                  "Compte",
                  details.isActive
                    ? "Connexion autorisée"
                    : "Connexion bloquée",
                ],
              ].map(([label, value]) => (
                <div key={label} className="rounded-lg bg-white p-3">
                  <dt className="text-xs text-[#687995]">{label}</dt>

                  <dd className="mt-1 text-sm font-semibold break-all text-[#142D56]">
                    {value}
                  </dd>
                </div>
              ))}
            </dl>

            {!data?.canManage && (
              <p className="mt-3 rounded-lg bg-[#FBF7EC] px-3 py-2 text-xs text-[#7A5A1E]">
                La modification de ce compte est réservée à
                l&apos;administrateur de l&apos;agence.
              </p>
            )}

            <button
              type="button"
              onClick={() => setDetails(null)}
              className="mt-4 w-full rounded-lg bg-[#142D56] py-2 text-sm text-white hover:bg-[#263F68]"
            >
              Fermer
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
