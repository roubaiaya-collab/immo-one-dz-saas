"use client";

import { useCallback, useEffect, useState } from "react";
import { Home, Users, CalendarDays, Wallet } from "lucide-react";
import { getDashboard } from "@/lib/api/dashboard";
import type { DashboardData } from "./types";

function conversionClass(value: number) {
  if (value >= 20) return "bg-[#C9F0C9] text-[#1E7B2E]";
  if (value >= 15) return "bg-[#FBDDC2] text-[#B8651B]";
  return "bg-[#F8C9C9] text-[#B32727]";
}

const card =
  "rounded-[10px] bg-white shadow-[0_2px_7px_rgba(0,0,0,0.10)]";

/* ---------- Export report to CSV ---------- */

function exportReport(report: DashboardData["reports"][number], data: DashboardData) {
  const rows = [
    ["IMMO ONE DZ"],
    ["Rapport", report.title],
    ["Période", report.meta],
    [],
    ["INDICATEURS PRINCIPAUX"],
    ["Indicateur", "Valeur"],
    ["Biens disponibles", String(data.kpis.biensDisponibles)],
    ["Biens gérés", String(data.kpis.biensGeres)],
    ["Clients suivis", String(data.kpis.clientsSuivis)],
    ["Nouveaux prospects", String(data.kpis.nouveauxProspects)],
    ["Visites prévues", String(data.kpis.visitesPrevues)],
    ["Transactions du mois", String(data.kpis.transactionsMois)],
    ["Ventes", String(data.kpis.ventes)],
    ["Locations", String(data.kpis.locations)],
    [],
    ["SUIVI DES AGENTS"],
    [
      "Agent",
      "Clients suivis",
      "Biens gérés",
      "Visites",
      "Transactions",
      "Conversion",
      "Relances",
    ],
    ...data.agents.map((a) => [
      a.name,
      String(a.clients),
      String(a.biens),
      String(a.visites),
      String(a.transactions),
      `${a.conversion}%`,
      String(a.relances),
    ]),
    [],
    ["ÉVOLUTION DES TRANSACTIONS"],
    ["Mois", "Transactions"],
    ...data.months.map((m) => [m.label, String(m.value)]),
    ["Total", String(data.totalTransactions)],
    [],
    ["DEMANDE DU MARCHÉ"],
    ["Zone", "Pourcentage"],
    ...data.zones.map((z) => [z.name, `${z.percent}%`]),
    [],
    ["TYPES DE BIENS"],
    ["Type", "Pourcentage"],
    ...data.propertyTypes.map((t) => [t.label, `${t.percent}%`]),
  ];

  const csv = rows
    .map((row) =>
      row
        .map((cell) => `"${String(cell ?? "").replace(/"/g, '""')}"`)
        .join(";")
    )
    .join("\n");

  const blob = new Blob(["\uFEFF" + csv], {
    type: "text/csv;charset=utf-8;",
  });

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = url;
  link.download = `${report.title.replace(/[^a-z0-9]/gi, "_")}.csv`;

  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);

  URL.revokeObjectURL(url);
}

export default function ManagerDashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      setData(await getDashboard());
    } catch {
      setError("Impossible de charger les données.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  /* ---------- Valeurs dérivées des données ---------- */

  const k = data?.kpis;
  const s = data?.stats;

  const kpiCards =
    k &&
    [
      {
        label: "Biens disponibles",
        value: k.biensDisponibles,
        sub: `sur ${k.biensGeres} biens gérés`,
        icon: Home,
      },
      {
        label: "Clients suivis",
        value: k.clientsSuivis,
        sub: `+${k.nouveauxProspects} nouveaux prospects`,
        icon: Users,
      },
      {
        label: "Visites prévues",
        value: k.visitesPrevues,
        sub: `ce mois · ${k.relances} relances`,
        icon: CalendarDays,
      },
      {
        label: "Transactions du mois",
        value: k.transactionsMois,
        sub: `${k.ventes} ventes · ${k.locations} locations`,
        icon: Wallet,
      },
    ];

  const statCards =
    s &&
    [
      {
        label: "Biens en négociation",
        value: String(s.biensEnNegociation),
        sub: `dont ${s.biensReserves} réservés`,
      },
      {
        label: "Demandes actives",
        value: String(s.demandesActives),
        sub: "clients en recherche",
      },
      {
        label: "Relances à effectuer",
        value: String(s.relancesAFaire),
        sub: "à traiter cette semaine",
      },
      {
        label: "Recommandations IA acceptées",
        value: `${s.recoIaAcceptees} %`,
        sub: `${s.rapprochements} rapprochements générés`,
      },
    ];

  const maxValue = data
    ? Math.max(...data.months.map((m) => m.value), 5)
    : 20;

  const chartMax = Math.ceil(maxValue / 5) * 5;

  const ticks = Array.from(
    { length: chartMax / 5 + 1 },
    (_, i) => chartMax - i * 5
  );

  return (
    <div className="min-h-[calc(100vh-73px)] bg-[#F6F7EC] px-4 pb-8 pt-4 text-[#122954] md:px-[14px]">

      {/* Heading */}

      <div className="mb-3 flex items-start justify-between gap-3">
        <div>
          <h1 className="text-[19px] leading-tight font-bold">
            Tableau de bord Manager
          </h1>
          <p className="mt-[3px] text-[7px] text-[#555]">
            Supervisez les opérations, les employés, les performances et les rapports de l’agence.
          </p>
        </div>

        <span className="rounded-full bg-[#122954] px-[18px] py-[5px] text-[9px] font-medium text-white">
          Manager
        </span>
      </div>

      {/* États : chargement / erreur */}

      {loading && (
        <p className="text-xs text-[#555]">Chargement…</p>
      )}

      {error && (
        <div className="flex items-center gap-3 text-xs text-red-600">
          <span>{error}</span>
          <button
            type="button"
            onClick={load}
            className="cursor-pointer rounded-full border border-[#B58A3D] px-3 py-1 text-[#142D56] hover:bg-[#F7F2E8]"
          >
            Réessayer
          </button>
        </div>
      )}

      {data && kpiCards && statCards && (
        <>
          {/* KPI cards */}

          <div className="mb-2 grid grid-cols-2 gap-2 md:grid-cols-4">
            {kpiCards.map(({ label, value, sub, icon: Icon }) => (
              <div
                key={label}
                className="relative rounded-[8px] bg-[#AD833C] px-3 py-[10px] text-white shadow-[0_2px_5px_rgba(0,0,0,0.12)]"
              >
                <p className="text-[8px]">{label}</p>
                <p className="mt-1 text-[22px] leading-none font-bold">
                  {value}
                </p>
                <p className="mt-[5px] text-[7px] opacity-90">{sub}</p>
                <Icon size={13} className="absolute top-[10px] right-3" />
              </div>
            ))}
          </div>

          {/* Secondary stats */}

          <div className="mb-3 grid grid-cols-2 gap-2 md:grid-cols-4">
            {statCards.map(({ label, value, sub }) => (
              <div
                key={label}
                className="rounded-[6px] border-l-[3px] border-[#AD833C] bg-[#F6F7EC] px-[9px] py-[6px] shadow-[0_1px_4px_rgba(0,0,0,0.15)]"
              >
                <p className="text-[7px]">{label}</p>
                <p className="text-[17px] leading-tight font-bold">
                  {value}
                </p>
                <p className="text-[6px] text-[#555]">{sub}</p>
              </div>
            ))}
          </div>

          {/* Chart + market */}

          <div className="mb-3 grid grid-cols-1 gap-2 md:grid-cols-[1.45fr_1fr]">

            <section className={`${card} p-3`}>
              <div className="flex items-start justify-between">
                <h2 className="text-[10px] font-bold">
                  Évolution des transactions
                </h2>
                <p className="text-[6px] text-[#555]">
                  Total sur {data.months.length} mois · {data.totalTransactions} transactions
                </p>
              </div>

              <p className="mb-2 text-[6px] text-[#555]">
                Ventes et locations conclues par mois
              </p>

              <div className="flex h-[130px] gap-2">
                <div className="flex flex-col justify-between pb-[18px] text-[6px] text-[#555]">
                  {ticks.map((n) => (
                    <span key={n}>{n}</span>
                  ))}
                </div>

                <div className="flex flex-1 items-end justify-between gap-2 border-b border-l border-[#E6E6E6] px-3">
                  {data.months.map((m, i) => (
                    <div
                      key={m.label}
                      className="flex h-full flex-1 flex-col items-center justify-end"
                    >
                      <span className="mb-[2px] text-[6px]">
                        {m.value}
                      </span>

                      <div
                        className={`w-full max-w-[22px] rounded-t-[3px] ${
                          i === data.months.length - 1
                            ? "bg-[#AD833C]"
                            : "bg-[#122954]"
                        }`}
                        style={{
                          height: `${(m.value / chartMax) * 85}px`,
                        }}
                      />

                      <span className="mt-[3px] text-[6px] text-[#555]">
                        {m.label}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </section>

            <section className={`${card} p-3`}>
              <h2 className="text-[10px] font-bold">
                Demande du marché
              </h2>

              <p className="mb-2 text-[6px] text-[#555]">
                Zones géographiques les plus recherchées
              </p>

              <div className="flex flex-col gap-[7px]">
                {data.zones.map((z, i) => (
                  <div key={z.name}>
                    <div className="mb-[2px] flex justify-between text-[7px]">
                      <span>{z.name}</span>
                      <span>{z.percent} %</span>
                    </div>

                    <div className="h-[4px] w-full rounded-full bg-[#E6E2D3]">
                      <div
                        className={`h-full rounded-full ${
                          i === 0 ? "bg-[#AD833C]" : "bg-[#122954]"
                        }`}
                        style={{ width: `${z.percent}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>

              <p className="mt-3 mb-1 text-[7px]">
                Types de biens les plus demandés
              </p>

              <div className="flex flex-wrap gap-1">
                {data.propertyTypes.map((t) => (
                  <span
                    key={t.label}
                    className="rounded-full bg-[#EADFC3] px-2 py-[3px] text-[6px]"
                  >
                    {t.label} · {t.percent} %
                  </span>
                ))}
              </div>
            </section>

          </div>

          {/* Agents + reports */}

          <div className="grid grid-cols-1 gap-2 md:grid-cols-[1.9fr_1fr]">

            <section className={`${card} overflow-x-auto p-3`}>
              <div className="mb-2 flex items-center justify-between">
                <h2 className="text-[10px] font-bold">
                  Suivi des agents
                </h2>
                <span className="text-[6px] text-[#555]">
                  Ce mois
                </span>
              </div>

              <table className="w-full min-w-[420px] border-collapse text-[7px]">
                <thead>
                  <tr className="border-b border-[#E6E6E6] text-left text-[#555]">
                    <th className="py-1 font-normal">Agent</th>
                    <th className="py-1 font-normal">Clients suivis</th>
                    <th className="py-1 font-normal">Biens gérés</th>
                    <th className="py-1 font-normal">Visites</th>
                    <th className="py-1 font-normal">Transactions</th>
                    <th className="py-1 font-normal">Conversion</th>
                    <th className="py-1 font-normal">Relances</th>
                  </tr>
                </thead>

                <tbody>
                  {data.agents.map((a) => (
                    <tr
                      key={a.id}
                      className="border-b border-[#EFEFEF] text-[#444]"
                    >
                      <td className="h-[24px]">{a.name}</td>
                      <td>{a.clients}</td>
                      <td>{a.biens}</td>
                      <td>{a.visites}</td>
                      <td>{a.transactions}</td>
                      <td>
                        <span
                          className={`rounded-full px-2 py-[2px] ${conversionClass(
                            a.conversion
                          )}`}
                        >
                          {a.conversion} %
                        </span>
                      </td>
                      <td>{a.relances}</td>
                    </tr>
                  ))}

                  {data.agents.length === 0 && (
                    <tr>
                      <td colSpan={7} className="h-[24px] text-[#555]">
                        Aucun agent.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </section>

            <section className={`${card} p-3`}>
              <h2 className="mb-2 text-[10px] font-bold">
                Rapports
              </h2>

              <ul className="flex flex-col gap-3">
                {data.reports.map((r) => (
                  <li
                    key={r.id}
                    className="flex items-center justify-between gap-2"
                  >
                    <div>
                      <p className="text-[7px] font-medium">
                        {r.title}
                      </p>
                      <p className="text-[5.5px] text-[#555]">
                        {r.meta}
                      </p>
                    </div>

                    {/* Bouton Exporter fonctionnel */}

                    <button
                      type="button"
                      onClick={() => exportReport(r, data)}
                      className="cursor-pointer rounded-full bg-[#122954] px-3 py-[4px] text-[7px] text-white transition hover:bg-[#AD833C]"
                    >
                      Exporter
                    </button>
                  </li>
                ))}

                {data.reports.length === 0 && (
                  <li className="text-[7px] text-[#555]">
                    Aucun rapport.
                  </li>
                )}
              </ul>

              <a
                href="/manager/reports"
                className="mt-3 inline-block text-[7px] text-[#2F6FD0] hover:underline"
              >
                Voir tous les rapports
              </a>
            </section>

          </div>
        </>
      )}

    </div>
  );
}
