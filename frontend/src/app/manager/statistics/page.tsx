"use client";

import { useEffect, useState } from "react";
import { getStatisticsData } from "@/lib/api/statistis";

import type {
  Period,
  StatisticsData,
} from "./types";

export default function StatisticsPage() {
  const [data, setData] = useState<StatisticsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [period, setPeriod] = useState<Period>("6months");
  const [selectedDetails, setSelectedDetails] = useState<{
    title: string;
    items: string[];
  } | null>(null);

  useEffect(() => {
    let active = true;

    async function loadStatistics() {
      setLoading(true);
      setError("");

      try {
        const result = await getStatisticsData(period);

        if (active) {
          setData(result);
        }
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : "Impossible de charger les statistiques."
          );
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    loadStatistics();

    return () => {
      active = false;
    };
  }, [period]);

  const periods: { label: string; value: Period }[] = [
    { label: "Ce mois", value: "month" },
    { label: "3 derniers mois", value: "3months" },
    { label: "6 derniers mois", value: "6months" },
    { label: "Cette année", value: "year" },
  ];

  if (loading && !data) {
    return (
      <div className="flex min-h-[400px] items-center justify-center">
        <p className="text-sm text-[#687995]">
          Chargement des statistiques...
        </p>
      </div>
    );
  }

  if (error && !data) {
    return (
      <div className="rounded-lg bg-white p-6 text-center text-sm text-red-500">
        {error}
      </div>
    );
  }

  if (!data) {
    return (
      <div className="rounded-lg bg-white p-6 text-center text-sm text-[#687995]">
        Aucune donnée disponible.
      </div>
    );
  }

  const maxTransaction = Math.max(
    ...data.transactions.map((item) => item.value),
    1
  );

  return (
    <div className="min-h-screen bg-[#FFFBE8] px-4 py-5 md:px-6">

      {/* Page Header */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-black">
            Statistiques et performances
          </h1>

          <p className="text-[10px] text-[#687995]">
            Évaluation de l'activité, zones recherchées et efficacité de l'IA.
          </p>
        </div>

        <span className="rounded-full bg-[#142D56] px-5 py-1 text-xs text-white">
          Manager
        </span>
      </div>

      {/* Period Filter */}
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <span className="mr-1 text-xs font-semibold text-[#142D56]">
          Période :
        </span>

        {periods.map((item) => (
          <button
            key={item.value}
            onClick={() => setPeriod(item.value)}
            className={`rounded-full border px-3 py-1.5 text-[10px] transition ${
              period === item.value
                ? "border-[#142D56] bg-[#142D56] text-white"
                : "border-[#E9E5D6] bg-white text-[#142D56] hover:bg-[#F1E5C8]"
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {error && (
        <div className="mb-3 rounded-md bg-red-50 p-3 text-xs text-red-600">
          {error}
        </div>
      )}

      {loading && (
        <p className="mb-3 text-xs text-[#687995]">
          Actualisation des statistiques...
        </p>
      )}

      {/* Statistics Cards */}
      <div className="mb-3 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {data.stats.map((stat) => (
          <button
            key={stat.id}
            onClick={() =>
              setSelectedDetails({
                title: stat.label,
                items: stat.details,
              })
            }
            className={`rounded-md border border-[#E9E5D6] p-3 text-left shadow-sm transition hover:-translate-y-0.5 hover:shadow-md ${
              stat.highlight
                ? "bg-[#CBA45C]"
                : "bg-[#F7F7ED]"
            }`}
          >
            <p
              className={`text-[11px] ${
                stat.highlight ? "text-white" : "text-[#142D56]"
              }`}
            >
              {stat.label}
            </p>

            <p
              className={`mt-1 text-2xl font-bold ${
                stat.highlight ? "text-white" : "text-[#142D56]"
              }`}
            >
              {stat.value}
            </p>

            <p
              className={`text-[9px] ${
                stat.highlight ? "text-white" : "text-[#687995]"
              }`}
            >
              {stat.description}
            </p>

            <p
              className={`mt-2 text-[9px] underline ${
                stat.highlight ? "text-white" : "text-[#AD833C]"
              }`}
            >
              Voir les détails
            </p>
          </button>
        ))}
      </div>

      {/* Charts Section */}
      <div className="mb-3 grid grid-cols-1 gap-3 lg:grid-cols-[1.4fr_1fr]">

   {/* Transactions Chart */}
<div className="rounded-lg border border-[#E9E5D6] bg-[#F7F7ED] p-4 shadow-sm">
  <h2 className="text-lg font-bold text-[#142D56]">
    Évolution des transactions
  </h2>

  <p className="mb-3 text-[11px] text-[#687995]">
    Ventes et locations conclues par mois
  </p>

  {data.transactions.length === 0 ? (
    <div className="flex h-[210px] items-center justify-center">
      <p className="text-xs text-[#687995]">
        Aucune transaction disponible pour cette période.
      </p>
    </div>
  ) : (
    (() => {
      const maxValue = Math.max(
        ...data.transactions.map((item) => item.value),
        1
      );

      const maxScale = Math.max(
        6,
        Math.ceil(maxValue / 6) * 6
      );

      const ticks = Array.from(
        { length: 5 },
        (_, index) => (maxScale / 4) * (4 - index)
      );

      const chartHeight = 155;
      const chartWidth = 700;
      const leftSpace = 38;
      const bottomSpace = 30;
      const availableWidth = chartWidth - leftSpace - 10;

      const slotWidth =
        availableWidth / data.transactions.length;

      const barWidth = Math.min(
        42,
        slotWidth * 0.42
      );

      return (
        <div className="w-full overflow-x-auto">
          <svg
            viewBox={`0 0 ${chartWidth} ${chartHeight + bottomSpace}`}
            className="h-[215px] w-full"
            preserveAspectRatio="xMidYMid meet"
            role="img"
            aria-label="Évolution des transactions par mois"
          >
            {/* Grid lines */}
            {ticks.map((tick, index) => {
              const y =
                (index / 4) * chartHeight + 8;

              return (
                <g key={index}>
                  <line
                    x1={leftSpace}
                    y1={y}
                    x2={chartWidth - 5}
                    y2={y}
                    stroke="#E0E1DA"
                    strokeWidth="1"
                  />

                  <text
                    x={leftSpace - 9}
                    y={y + 4}
                    textAnchor="end"
                    fontSize="10"
                    fill="#687995"
                  >
                    {Math.round(tick)}
                  </text>
                </g>
              );
            })}

            {/* Transaction bars */}
            {data.transactions.map((item, index) => {
              const barHeight =
                (item.value / maxScale) *
                (chartHeight - 8);

              const x =
                leftSpace +
                slotWidth * index +
                (slotWidth - barWidth) / 2;

              const y =
                chartHeight + 8 - barHeight;

              const isLast =
                index === data.transactions.length - 1;

              return (
                <g
                  key={item.month}
                  onClick={() =>
                    setSelectedDetails({
                      title: `Transactions — ${item.month}`,
                      items: item.details,
                    })
                  }
                  className="cursor-pointer"
                >
                  <rect
                    x={x}
                    y={y}
                    width={barWidth}
                    height={barHeight}
                    rx="5"
                    fill={isLast ? "#CBA45C" : "#142D56"}
                    className="transition-opacity hover:opacity-75"
                  />

                  <text
                    x={x + barWidth / 2}
                    y={y - 7}
                    textAnchor="middle"
                    fontSize="11"
                    fontWeight="600"
                    fill="#142D56"
                  >
                    {item.value}
                  </text>

                  <text
                    x={x + barWidth / 2}
                    y={chartHeight + 27}
                    textAnchor="middle"
                    fontSize="10"
                    fill="#687995"
                  >
                    {item.month}
                  </text>

                  {/* Larger invisible click area */}
                  <rect
                    x={leftSpace + slotWidth * index}
                    y={8}
                    width={slotWidth}
                    height={chartHeight + 25}
                    fill="transparent"
                  />
                </g>
              );
            })}
          </svg>
        </div>
      );
    })()
  )}
</div>
        {/* Most Searched Zones */}
        <div className="rounded-md border border-[#E9E5D6] bg-[#F7F7ED] p-3 shadow-sm">
          <h2 className="mb-3 text-sm font-bold text-[#142D56]">
            Zones les plus recherchées
          </h2>

          {data.zones.length === 0 ? (
            <p className="text-xs text-[#687995]">
              Aucune demande disponible pour cette période.
            </p>
          ) : (
            <div className="space-y-3">
              {data.zones.map((zone) => (
                <button
                  key={zone.name}
                  onClick={() =>
                    setSelectedDetails({
                      title: `Demandes — ${zone.name}`,
                      items: zone.details,
                    })
                  }
                  className="w-full text-left"
                >
                  <div className="mb-1 flex justify-between text-[9px]">
                    <span className="text-[#34445A]">
                      {zone.name}
                    </span>

                    <span className="font-semibold text-[#142D56]">
                      {zone.percentage} % ({zone.count})
                    </span>
                  </div>

                  <div className="h-[4px] overflow-hidden rounded-full bg-[#E2E2D9]">
                    <div
                      className="h-full rounded-full bg-[#CBA45C]"
                      style={{ width: `${zone.percentage}%` }}
                    />
                  </div>
                </button>
              ))}
            </div>
          )}

          <h3 className="mb-2 mt-4 text-[10px] font-semibold text-[#142D56]">
            Types de biens demandés
          </h3>

          <div className="flex flex-wrap gap-1">
            {data.propertyTypes.length === 0 ? (
              <p className="text-[9px] text-[#687995]">
                Aucune demande disponible.
              </p>
            ) : (
              data.propertyTypes.map((type) => (
                <button
                  key={type.name}
                  onClick={() =>
                    setSelectedDetails({
                      title: `Demandes — ${type.name}`,
                      items: type.details,
                    })
                  }
                  className={`rounded-full px-2 py-1 text-[8px] ${type.color}`}
                >
                  {type.name} - {type.percentage} %
                </button>
              ))
            )}
          </div>
        </div>
      </div>

      {/* AI Recommendations */}
      <div className="rounded-md border border-[#E9E5D6] bg-[#F7F7ED] p-4 shadow-sm">
        <h2 className="mb-3 text-sm font-bold text-[#142D56]">
          Recommandations IA
        </h2>

        {!data.recommendations ||
        data.recommendations.length === 0 ? (
          <p className="py-3 text-xs text-[#687995]">
            Les statistiques des recommandations IA ne sont pas encore disponibles.
          </p>
        ) : (
          <>
            <div className="mb-5">
              <p className="mb-1 text-[10px] text-[#687995]">
                Taux d'acceptation : {data.acceptanceRate ?? 0} %
              </p>

              <div className="h-[6px] overflow-hidden rounded-full bg-[#E2E2D9]">
                <div
                  className="h-full rounded-full bg-[#CBA45C]"
                  style={{
                    width: `${data.acceptanceRate ?? 0}%`,
                  }}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-5 md:grid-cols-4">
              {data.recommendations.map((item) => (
                <div key={item.label}>
                  <p className={`text-2xl font-bold ${item.color}`}>
                    {item.value}
                  </p>

                  <p className="text-[10px] text-[#333333]">
                    {item.label}
                  </p>
                </div>
              ))}
            </div>
          </>
        )}
      </div>

      {/* Details Modal */}
      {selectedDetails && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          onClick={() => setSelectedDetails(null)}
        >
          <div
            className="w-full max-w-md rounded-lg bg-white p-5 shadow-xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-sm font-bold text-[#142D56]">
                {selectedDetails.title}
              </h2>

              <button
                onClick={() => setSelectedDetails(null)}
                className="text-lg text-[#687995]"
              >
                ×
              </button>
            </div>

            {selectedDetails.items.length === 0 ? (
              <p className="text-xs text-[#687995]">
                Aucun détail disponible.
              </p>
            ) : (
              <div className="max-h-[300px] space-y-2 overflow-y-auto">
                {selectedDetails.items.map((item, index) => (
                  <div
                    key={index}
                    className="rounded-md bg-[#F7F7ED] p-3 text-xs text-[#34445A]"
                  >
                    {item}
                  </div>
                ))}
              </div>
            )}

            <button
              onClick={() => setSelectedDetails(null)}
              className="mt-5 w-full rounded-md bg-[#142D56] py-2 text-xs text-white"
            >
              Fermer
            </button>
          </div>
        </div>
      )}
    </div>
  );
}