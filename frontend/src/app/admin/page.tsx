"use client";

import { useCallback, useEffect, useState } from "react";

import {
  Users,
  Building2,
  UserCheck,
  AlertCircle,
  TrendingUp,
  ArrowUpRight,
} from "lucide-react";

import { getAdminDashboard } from "@/lib/api/admin-dashboard";

import type {
  AdminDashboardData,
  AdminStatIcon,
} from "./types";

const iconMap = {
  users: Users,
  agents: UserCheck,
  buildings: Building2,
  reports: AlertCircle,
};

const months = [
  "Jan", "Fév", "Mar", "Avr",
  "Mai", "Juin", "Juil", "Août",
  "Sep", "Oct", "Nov", "Déc",
];

const summaryColors = {
  gold: "bg-[#B58A3D]",
  navy: "bg-[#142D56]",
  green: "bg-green-500",
};

export default function AdminDashboard() {
  const [data, setData] = useState<AdminDashboardData | null>(null);

  const [loading, setLoading] = useState(true);

  const [error, setError] = useState<string | null>(null);

  const [period, setPeriod] = useState<"year" | "month">("year");

  const [showAll, setShowAll] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const result = await getAdminDashboard();
      setData(result);
    } catch {
      setError("Impossible de charger les données.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const bars =
    period === "year"
      ? data?.yearlyBars
      : data?.monthlyBars;

  const displayedActivities = showAll
    ? data?.activities
    : data?.activities.slice(0, 3);

  return (
    <div className="space-y-8">

      {/* Heading */}

      <div>
        <p className="text-sm text-gray-500">
          Accueil / Administration
        </p>

        <h1 className="mt-2 text-2xl font-bold text-[#142D56] md:text-3xl">
          Tableau de bord
        </h1>

        <p className="mt-2 text-sm text-gray-500">
          Bienvenue dans votre espace d&apos;administration.
        </p>
      </div>

      {/* Loading */}

      {loading && (
        <div className="rounded-xl border border-gray-100 bg-white p-6 text-sm text-gray-500 shadow-sm">
          Chargement des données...
        </div>
      )}

      {/* Error */}

      {error && (
        <div className="flex items-center justify-between rounded-xl border border-red-100 bg-white p-5 text-sm text-red-600 shadow-sm">
          <span>{error}</span>

          <button
            type="button"
            onClick={load}
            className="rounded-lg border border-[#B58A3D] px-4 py-2 text-[#142D56] hover:bg-[#F7F2E8]"
          >
            Réessayer
          </button>
        </div>
      )}

      {data && (
        <>

          {/* Statistics */}

          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">

            {data.stats.map((stat) => {
              const Icon =
                iconMap[stat.icon as AdminStatIcon];

              return (
                <div
                  key={stat.title}
                  className="rounded-xl border border-gray-100 bg-white p-5 shadow-sm"
                >
                  <div className="flex items-center justify-between">

                    <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-[#F7F2E8] text-[#B58A3D]">
                      <Icon size={23} />
                    </div>

                    <span
                      className={`flex items-center gap-1 text-xs font-semibold ${
                        stat.change.startsWith("-")
                          ? "text-red-500"
                          : "text-green-600"
                      }`}
                    >
                      <TrendingUp size={14} />
                      {stat.change}
                    </span>

                  </div>

                  <p className="mt-5 text-sm text-gray-500">
                    {stat.title}
                  </p>

                  <h2 className="mt-1 text-3xl font-bold text-[#142D56]">
                    {String(stat.value).padStart(2, "0")}
                  </h2>
                </div>
              );
            })}

          </div>

          {/* Chart + Summary */}

          <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">

            {/* Activity chart */}

            <div className="rounded-xl border border-gray-100 bg-white p-6 shadow-sm xl:col-span-2">

              <div className="flex items-center justify-between">

                <div>
                  <h2 className="font-bold text-[#142D56]">
                    Activité générale
                  </h2>

                  <p className="mt-1 text-sm text-gray-500">
                    Évolution des activités durant l&apos;année
                  </p>
                </div>

                <select
                  value={period}
                  onChange={(e) =>
                    setPeriod(e.target.value as "year" | "month")
                  }
                  className="cursor-pointer rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs text-gray-600 outline-none focus:border-[#B58A3D]"
                >
                  <option value="year">Cette année</option>
                  <option value="month">Ce mois</option>
                </select>

              </div>

              <div className="mt-8 flex h-[220px] items-end justify-between gap-3 border-b border-gray-200 px-2">

                {bars?.map((height, index) => (
                  <div
                    key={index}
                    className="flex h-full flex-1 items-end justify-center"
                  >
                    <div
                      title={`${height}%`}
                      style={{ height: `${height}%` }}
                      className="w-full max-w-[35px] rounded-t-md bg-[#B58A3D] transition hover:bg-[#142D56]"
                    />
                  </div>
                ))}

              </div>

              <div className="mt-3 flex justify-between text-xs text-gray-400">
                {months.map((month) => (
                  <span key={month}>{month}</span>
                ))}
              </div>

            </div>

            {/* Summary */}

            <div className="rounded-xl border border-gray-100 bg-white p-6 shadow-sm">

              <h2 className="font-bold text-[#142D56]">
                Résumé
              </h2>

              <p className="mt-1 text-sm text-gray-500">
                État général de l&apos;agence
              </p>

              <div className="mt-7 space-y-6">

                {data.summary.map((item) => (
                  <div key={item.label}>

                    <div className="mb-2 flex justify-between text-sm">

                      <span className="text-gray-600">
                        {item.label}
                      </span>

                      <span className="font-semibold text-[#142D56]">
                        {item.percentage}%
                      </span>

                    </div>

                    <div className="h-2 rounded-full bg-gray-100">

                      <div
                        style={{
                          width: `${Math.min(
                            Math.max(item.percentage, 0),
                            100
                          )}%`,
                        }}
                        className={`h-2 rounded-full ${summaryColors[item.color]}`}
                      />

                    </div>

                  </div>
                ))}

              </div>

            </div>

          </div>

          {/* Recent activities */}

          <div className="overflow-hidden rounded-xl border border-gray-100 bg-white shadow-sm">

            <div className="flex items-center justify-between border-b border-gray-100 p-5">

              <div>
                <h2 className="font-bold text-[#142D56]">
                  Activités récentes
                </h2>

                <p className="mt-1 text-sm text-gray-500">
                  Les dernières opérations effectuées
                </p>
              </div>

              <button
                type="button"
                onClick={() => setShowAll((previous) => !previous)}
                className="flex items-center gap-1 text-sm font-semibold text-[#B58A3D] hover:text-[#142D56]"
              >
                {showAll ? "Voir moins" : "Voir tout"}

                <ArrowUpRight size={16} />
              </button>

            </div>

            <div className="overflow-x-auto">

              <table className="w-full min-w-[600px] text-left text-sm">

                <thead className="bg-[#FAFAF8] text-xs uppercase text-gray-500">

                  <tr>
                    <th className="px-6 py-4">Utilisateur</th>
                    <th className="px-6 py-4">Activité</th>
                    <th className="px-6 py-4">Date</th>
                    <th className="px-6 py-4">Statut</th>
                  </tr>

                </thead>

                <tbody>

                  {displayedActivities?.map((activity) => (

                    <tr
                      key={activity.id}
                      className="border-t border-gray-100"
                    >

                      <td className="px-6 py-4 font-medium text-[#142D56]">
                        {activity.name}
                      </td>

                      <td className="px-6 py-4 text-gray-600">
                        {activity.action}
                      </td>

                      <td className="px-6 py-4 text-gray-500">
                        {activity.date}
                      </td>

                      <td className="px-6 py-4">

                        <span
                          className={`rounded-full px-3 py-1 text-xs font-medium ${
                            activity.status === "Terminé"
                              ? "bg-green-50 text-green-700"
                              : "bg-yellow-50 text-yellow-700"
                          }`}
                        >
                          {activity.status}
                        </span>

                      </td>

                    </tr>

                  ))}

                  {data.activities.length === 0 && (
                    <tr>
                      <td
                        colSpan={4}
                        className="px-6 py-8 text-center text-gray-500"
                      >
                        Aucune activité récente.
                      </td>
                    </tr>
                  )}

                </tbody>

              </table>

            </div>

          </div>

        </>
      )}

    </div>
  );
}
