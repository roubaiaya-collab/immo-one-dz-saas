"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

import {
  getAgentActivity,
  getAgentsOverview,
  completeFollowUp,
} from "@/lib/agents";

import type {
  Agent,
  AgentActivity,
  AgentsOverview,
  FollowUp,
} from "./types";

import {
  X,
  Eye,
  CheckCircle,
  Clock,
  RefreshCw,
} from "lucide-react";

const card =
  "rounded-[8px] bg-[#F6F7EC] shadow-[0_1px_5px_rgba(0,0,0,0.12)]";

export default function AgentPage() {
  const [overview, setOverview] =
    useState<AgentsOverview | null>(null);

  const [activity, setActivity] =
    useState<AgentActivity | null>(null);

  const [selected, setSelected] =
    useState<Agent | null>(null);

  const [detailsAgent, setDetailsAgent] =
    useState<Agent | null>(null);

  const [detailsFollowUp, setDetailsFollowUp] =
    useState<FollowUp | null>(null);

  const [filterAgent, setFilterAgent] =
    useState("all");

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [activityLoading, setActivityLoading] =
    useState(false);

  const [completingId, setCompletingId] =
    useState<string | null>(null);

  const loadActivity = useCallback(
    async (agent: Agent) => {
      setSelected(agent);
      setActivityLoading(true);

      try {
        const result = await getAgentActivity(
          agent.id,
          agent.name
        );

        setActivity(result);
      } catch {
        setActivity(null);
      } finally {
        setActivityLoading(false);
      }
    },
    []
  );

  const loadOverview = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const data = await getAgentsOverview();

      setOverview(data);

      if (data.agents.length > 0) {
        await loadActivity(data.agents[0]);
      } else {
        setSelected(null);
        setActivity(null);
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Impossible de charger les données."
      );
    } finally {
      setLoading(false);
    }
  }, [loadActivity]);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  const filteredAgents = useMemo(() => {
    if (!overview) return [];

    if (filterAgent === "all") {
      return overview.agents;
    }

    return overview.agents.filter(
      (agent) => agent.id === filterAgent
    );
  }, [overview, filterAgent]);

  const stats = overview?.stats;

  const statCards = stats
    ? [
        {
          label: "Clients suivis",
          value: stats.clientsSuivis,
          sub: `+${stats.nouveauxProspects} nouveaux prospects`,
          highlight: true,
        },
        {
          label: "Biens gérés",
          value: stats.biensGeres,
          sub: `${stats.biensDisponibles} disponibles`,
        },
        {
          label: "Visites réalisées",
          value: stats.visitesRealisees,
          sub: "ce mois",
        },
        {
          label: "Transactions conclues",
          value: stats.transactionsConclues,
          sub: `${stats.ventes} ventes · ${stats.locations} locations`,
        },
      ]
    : [];

  async function handleCompleteFollowUp(id: string) {
    if (!overview) return;

    setCompletingId(id);

    try {
      await completeFollowUp(id);

      setOverview((previous) => {
        if (!previous) return previous;

        return {
          ...previous,
          followUps: previous.followUps.map((item) =>
            item.id === id
              ? { ...item, status: "completed" }
              : item
          ),
        };
      });
    } catch (err) {
      alert(
        err instanceof Error
          ? err.message
          : "Impossible de terminer cette relance."
      );
    } finally {
      setCompletingId(null);
    }
  }

  const pendingFollowUps =
    overview?.followUps.filter(
      (item) => item.status === "pending"
    ) ?? [];

  const completedFollowUps =
    overview?.followUps.filter(
      (item) => item.status === "completed"
    ) ?? [];

  return (
    <div className="min-h-[calc(100vh-73px)] bg-[#F6F7EC] px-4 pb-8 pt-4 text-[#122954] md:px-[20px]">

      {/* Heading */}

      <div className="mb-3 flex items-start justify-between gap-3">
        <div>
          <h1 className="text-[20px] leading-tight font-bold">
            Suivi des agents
          </h1>

          <p className="mt-[3px] text-[8px] text-[#333]">
            Clients, biens, visites, transactions et relances de chaque agent.
          </p>
        </div>

        <span className="rounded-full bg-[#122954] px-[22px] py-[6px] text-[10px] font-medium text-white">
          Manager
        </span>
      </div>

      {/* Loading */}

      {loading && (
        <p className="text-xs text-[#555]">
          Chargement…
        </p>
      )}

      {/* Error */}

      {error && (
        <div className="flex flex-wrap items-center gap-3 text-xs text-red-600">
          <span>{error}</span>

          <button
            type="button"
            onClick={loadOverview}
            className="flex cursor-pointer items-center gap-1 rounded-full border border-[#B58A3D] px-3 py-1 text-[#142D56] hover:bg-[#F7F2E8]"
          >
            <RefreshCw size={12} />
            Réessayer
          </button>
        </div>
      )}

      {!loading && !error && overview && (
        <>
          {/* Statistics cards */}

          <div className="mb-3 grid grid-cols-2 gap-2 md:grid-cols-4">
            {statCards.map((s) => (
              <div
                key={s.label}
                className={`rounded-[8px] px-3 py-[9px] shadow-[0_1px_5px_rgba(0,0,0,0.12)] ${
                  s.highlight
                    ? "bg-[#AD833C] text-white"
                    : "bg-[#F6F7EC] text-[#122954]"
                }`}
              >
                <p className="text-[9px] font-medium">
                  {s.label}
                </p>

                <p className="mt-[3px] text-[22px] leading-none font-bold">
                  {s.value}
                </p>

                <p className="mt-[6px] text-[7px] opacity-90">
                  {s.sub}
                </p>
              </div>
            ))}
          </div>

          {/* Performance + Follow-ups */}

          <div className="mb-3 grid grid-cols-1 gap-2 md:grid-cols-[2.4fr_1fr]">

            {/* Performance */}

            <section className={`${card} overflow-x-auto p-3`}>
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-[11px] font-bold">
                  Performance par agent
                </h2>

                <select
                  value={filterAgent}
                  onChange={(e) => {
                    const value = e.target.value;
                    setFilterAgent(value);

                    if (value !== "all") {
                      const agent = overview.agents.find(
                        (item) => item.id === value
                      );

                      if (agent) loadActivity(agent);
                    }
                  }}
                  className="rounded-md border border-[#D8D5C8] bg-white px-2 py-1 text-[9px] outline-none"
                >
                  <option value="all">
                    Tous les agents
                  </option>

                  {overview.agents.map((agent) => (
                    <option
                      key={agent.id}
                      value={agent.id}
                    >
                      {agent.name}
                    </option>
                  ))}
                </select>
              </div>

              <table className="w-full min-w-[480px] border-collapse text-[8px]">
                <thead>
                  <tr className="text-left text-[#555]">
                    <th className="py-1 font-normal">Agent</th>
                    <th className="py-1 font-normal">Clients</th>
                    <th className="py-1 font-normal">Biens</th>
                    <th className="py-1 font-normal">Visites</th>
                    <th className="py-1 font-normal">Transactions</th>
                    <th className="py-1 font-normal">Relances</th>
                    <th className="py-1 font-normal">Conversion</th>
                  </tr>
                </thead>

                <tbody>
                  {filteredAgents.map((agent, index) => {
                    const isSelected =
                      selected?.id === agent.id;

                    const conversion =
                      agent.visites > 0
                        ? Number(
                            (
                              (agent.transactions /
                                agent.visites) *
                              100
                            ).toFixed(1)
                          )
                        : 0;

                    return (
                      <tr
                        key={agent.id}
                        aria-selected={isSelected}
                        className={`hover:bg-[#EAEBDD] ${
                          isSelected
                            ? "bg-[#E8E5D2]"
                            : index % 2 === 1
                              ? "bg-[#EFF0E4]"
                              : ""
                        }`}
                      >
                        <td className="h-[34px] pl-1 font-semibold">
                          <button
                            type="button"
                            onClick={() => {
                              loadActivity(agent);
                              setDetailsAgent(agent);
                            }}
                            className="cursor-pointer text-left text-[#142D56] underline decoration-[#B58A3D] underline-offset-2 hover:text-[#AD833C]"
                          >
                            {agent.name}
                          </button>
                        </td>

                        <td>{agent.clients}</td>
                        <td>{agent.biens}</td>
                        <td>{agent.visites}</td>
                        <td>{agent.transactions}</td>
                        <td>{agent.relances}</td>

                        <td>
                          <span className="rounded-full bg-[#CDEFD0] px-[10px] py-[3px] text-[7px] text-[#2E8B3E]">
                            {conversion} %
                          </span>
                        </td>
                      </tr>
                    );
                  })}

                  {filteredAgents.length === 0 && (
                    <tr>
                      <td
                        colSpan={7}
                        className="h-[34px] pl-1 text-[#555]"
                      >
                        Aucun agent disponible.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </section>

            {/* Follow-ups */}

            <section className={`${card} p-3`}>
              <h2 className="mb-3 text-[11px] font-bold">
                Relances en cours
              </h2>

              <div className="flex flex-col gap-3">
                {overview.followUps.length === 0 && (
                  <p className="text-[8px] text-[#555]">
                    Aucune relance disponible.
                  </p>
                )}

                {overview.followUps.map((followUp) => (
                  <div
                    key={followUp.id}
                    className="border-b border-[#E4E0D2] pb-3 last:border-0"
                  >
                    <p className="mb-[5px] text-[8px] text-[#333]">
                      {followUp.title}
                    </p>

                    <div className="mb-2 flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-[10px] py-[3px] text-[7px] ${
                          followUp.status === "completed"
                            ? "bg-[#CDEFD0] text-[#2E8B3E]"
                            : followUp.urgent
                              ? "bg-[#FBE2A8] text-[#B8861B]"
                              : "bg-[#EADFC3] text-[#AD833C]"
                        }`}
                      >
                        {followUp.status === "completed" ? (
                          <CheckCircle size={10} />
                        ) : (
                          <Clock size={10} />
                        )}

                        {followUp.status === "completed"
                          ? "Terminée"
                          : followUp.when}
                      </span>

                      {followUp.status === "pending" &&
                        followUp.urgent && (
                          <span className="text-[7px] text-red-500">
                            Urgente
                          </span>
                        )}
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          setDetailsFollowUp(followUp)
                        }
                        className="flex cursor-pointer items-center gap-1 rounded-md border border-[#142D56] px-2 py-1 text-[7px] text-[#142D56] hover:bg-[#E8EAF0]"
                      >
                        <Eye size={10} />
                        Voir détails
                      </button>

                      {followUp.status === "pending" && (
                        <button
                          type="button"
                          disabled={completingId === followUp.id}
                          onClick={() =>
                            handleCompleteFollowUp(followUp.id)
                          }
                          className="flex cursor-pointer items-center gap-1 rounded-md bg-[#142D56] px-2 py-1 text-[7px] text-white hover:bg-[#263F68] disabled:opacity-50"
                        >
                          <CheckCircle size={10} />

                          {completingId === followUp.id
                            ? "En cours..."
                            : "Terminer"}
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              <div className="mt-3 flex flex-wrap gap-3 text-[8px]">
                <span className="text-[#AD833C]">
                  En attente : {pendingFollowUps.length}
                </span>

                <span className="text-[#2E8B3E]">
                  Terminées : {completedFollowUps.length}
                </span>
              </div>
            </section>
          </div>

          {/* Agent activity */}

          <section className={`${card} p-3`}>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-[11px] font-bold">
                {selected
                  ? `${selected.name} · activité du mois`
                  : "Activité du mois"}
              </h2>

              <select
                value={selected?.id ?? ""}
                onChange={(e) => {
                  const agent = overview.agents.find(
                    (item) => item.id === e.target.value
                  );

                  if (agent) loadActivity(agent);
                }}
                className="rounded-md border border-[#D8D5C8] bg-white px-2 py-1 text-[9px] outline-none"
              >
                <option value="" disabled>
                  Choisir un agent
                </option>

                {overview.agents.map((agent) => (
                  <option
                    key={agent.id}
                    value={agent.id}
                  >
                    {agent.name}
                  </option>
                ))}
              </select>
            </div>

            {activityLoading && (
              <p className="text-[8px] text-[#555]">
                Chargement…
              </p>
            )}

            {!activityLoading && activity && (
              <div className="grid grid-cols-2 gap-x-4 gap-y-4 md:grid-cols-4">
                {(
                  [
                    ["Clients", activity.clients],
                    ["Biens", activity.biens],
                    ["Visites", activity.visites],
                    ["Transactions", activity.transactions],
                  ] as const
                ).map(([title, items]) => (
                  <div key={title}>
                    <h3 className="mb-2 text-[9px] font-semibold text-[#AD833C]">
                      {title}
                    </h3>

                    <ul className="flex flex-col gap-[14px] text-[8px] text-[#333]">
                      {items.map((item, index) => (
                        <li key={`${title}-${index}`}>
                          {item}
                        </li>
                      ))}

                      {items.length === 0 && (
                        <li className="text-[#999]">
                          Aucune activité.
                        </li>
                      )}
                    </ul>
                  </div>
                ))}
              </div>
            )}

            {!activityLoading && !activity && (
              <p className="text-[8px] text-[#555]">
                Aucune activité disponible.
              </p>
            )}
          </section>
        </>
      )}

      {/* Agent details modal */}

      {detailsAgent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-[420px] rounded-xl bg-[#F6F7EC] p-5 shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-sm font-bold text-[#142D56]">
                Détails de l'agent
              </h2>

              <button
                type="button"
                onClick={() => setDetailsAgent(null)}
                className="cursor-pointer text-[#555] hover:text-red-500"
              >
                <X size={18} />
              </button>
            </div>

            <h3 className="mb-3 text-lg font-bold text-[#AD833C]">
              {detailsAgent.name}
            </h3>

            <div className="grid grid-cols-2 gap-3">
              {[
                ["Clients", detailsAgent.clients],
                ["Biens", detailsAgent.biens],
                ["Visites", detailsAgent.visites],
                ["Transactions", detailsAgent.transactions],
                ["Relances", detailsAgent.relances],
                [
                  "Conversion",
                  `${
                    detailsAgent.visites > 0
                      ? (
                          (detailsAgent.transactions /
                            detailsAgent.visites) *
                          100
                        ).toFixed(1)
                      : "0"
                  } %`,
                ],
              ].map(([label, value]) => (
                <div
                  key={label}
                  className="rounded-lg bg-white p-3"
                >
                  <p className="text-[9px] text-[#687995]">
                    {label}
                  </p>

                  <p className="mt-1 text-lg font-bold text-[#142D56]">
                    {value}
                  </p>
                </div>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setDetailsAgent(null)}
              className="mt-4 w-full rounded-lg bg-[#142D56] py-2 text-xs text-white hover:bg-[#263F68]"
            >
              Fermer
            </button>
          </div>
        </div>
      )}

      {/* Follow-up details modal */}

      {detailsFollowUp && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-[380px] rounded-xl bg-[#F6F7EC] p-5 shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-sm font-bold text-[#142D56]">
                Détails de la relance
              </h2>

              <button
                type="button"
                onClick={() => setDetailsFollowUp(null)}
                className="cursor-pointer text-[#555] hover:text-red-500"
              >
                <X size={18} />
              </button>
            </div>

            <h3 className="mb-3 text-sm font-semibold text-[#AD833C]">
              {detailsFollowUp.title}
            </h3>

            <p className="mb-3 text-xs text-[#333]">
              {detailsFollowUp.details ||
                "Aucun détail supplémentaire disponible."}
            </p>

            <div className="mb-4 flex items-center gap-2 text-[10px]">
              <span className="font-semibold">
                Statut :
              </span>

              <span
                className={`rounded-full px-3 py-1 ${
                  detailsFollowUp.status === "completed"
                    ? "bg-[#CDEFD0] text-[#2E8B3E]"
                    : "bg-[#FBE2A8] text-[#B8861B]"
                }`}
              >
                {detailsFollowUp.status === "completed"
                  ? "Terminée"
                  : "En attente"}
              </span>
            </div>

            <button
              type="button"
              onClick={() => setDetailsFollowUp(null)}
              className="w-full rounded-lg bg-[#142D56] py-2 text-xs text-white hover:bg-[#263F68]"
            >
              Fermer
            </button>
          </div>
        </div>
      )}
    </div>
  );
}