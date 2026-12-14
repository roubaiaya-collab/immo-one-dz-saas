"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";

import {
  ArrowRight,
  BellRing,
  CalendarCheck,
  CalendarDays,
  Sparkles,
  Users,
} from "lucide-react";

import type { Client } from "@/app/manager/clients/types";
import type { Visit, VisitStatus } from "@/app/manager/visits/types";
import { getClientsData } from "@/lib/api/clients";
import { apiErrorMessage } from "@/lib/api/bff-client";
import { getVisits } from "@/lib/api/visits";

import type { AgentStat, DailyProgram } from "./types";

const icons = {
  clients: Users,
  visits: CalendarCheck,
  reminders: BellRing,
};

const PROGRAM_STATUS_STYLE: Record<VisitStatus, string> = {
  "À confirmer": "bg-[#F9CACA] text-red-600",
  Confirmée: "bg-[#D5F9CB] text-green-700",
  Terminée: "bg-[#DCE6F5] text-[#3B5B8C]",
  Annulée: "bg-[#E5E6E8] text-gray-600",
};

function todayKey(): string {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}

function buildStats(clients: Client[], visits: Visit[]): AgentStat[] {
  const today = todayKey();

  return [
    {
      id: "clients",
      label: "Clients de l'agence",
      value: clients.length,
      icon: "clients",
      color: "#142D56",
    },
    {
      id: "visits",
      label: "Visites aujourd'hui",
      value: visits.filter((visit) => visit.scheduledDate === today)
        .length,
      icon: "visits",
      color: "#142D56",
    },
    {
      id: "reminders",
      label: "Relances à effectuer",
      value: clients.filter(
        (client) => client.followUpStatus === "À relancer",
      ).length,
      icon: "reminders",
      color: "#CBA45C",
    },
  ];
}

function buildProgram(visits: Visit[]): DailyProgram[] {
  const today = todayKey();

  return visits
    .filter((visit) => visit.scheduledDate === today)
    .sort((first, second) =>
      `${first.scheduledDate}T${first.scheduledTime}`.localeCompare(
        `${second.scheduledDate}T${second.scheduledTime}`,
      ),
    )
    .map((visit) => ({
      id: visit.id,
      time: visit.scheduledTime,
      title:
        visit.visitType +
        (visit.propertyReference
          ? ` – ${visit.propertyReference}`
          : ""),
      client: visit.clientName,
      status: visit.status,
    }));
}

export default function AgentDashboardView({
  agentName,
}: {
  agentName: string;
}) {
  const [clients, setClients] = useState<Client[]>([]);
  const [visits, setVisits] = useState<Visit[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadDashboard = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const [clientsData, visitRows] = await Promise.all([
        getClientsData(),
        getVisits(),
      ]);

      setClients(clientsData.clients);
      setVisits(visitRows);
    } catch (loadError) {
      setError(
        apiErrorMessage(
          loadError,
          "Impossible de charger votre tableau de bord.",
        ),
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  const stats = useMemo(
    () => buildStats(clients, visits),
    [clients, visits],
  );

  const program = useMemo(() => buildProgram(visits), [visits]);

  return (
    <div className="min-h-[calc(100vh-64px)] bg-[#FFFBE8]">
      {/* Welcome section */}

      <section className="bg-[#142D56] px-6 py-7 text-white sm:px-8">
        <p className="mb-3 text-sm font-bold uppercase tracking-wide text-[#CBA45C]">
          Espace Agent
        </p>

        <h1 className="text-2xl font-bold sm:text-[28px]">
          Bonjour, {agentName} 👋
        </h1>

        <p className="mt-3 text-sm text-white/90">
          Voici votre activité pour aujourd&apos;hui.
        </p>
      </section>

      {/* Dashboard content */}

      <div className="space-y-5 p-4 sm:p-6">
        {error && (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
          >
            <span>{error}</span>

            <button
              type="button"
              onClick={() => void loadDashboard()}
              className="rounded-lg border border-red-300 px-3 py-1.5 text-xs font-semibold hover:bg-red-100"
            >
              Réessayer
            </button>
          </div>
        )}

        {/* Statistics cards */}

        <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {loading ? (
            <p className="rounded-[22px] border border-[#E9E5DA] bg-white p-5 text-sm text-[#687995] sm:col-span-2 xl:col-span-3">
              Chargement de votre activité...
            </p>
          ) : (
            stats.map((stat) => {
              const Icon = icons[stat.icon];

              return (
                <article
                  key={stat.id}
                  className="flex min-h-[120px] items-center gap-4 rounded-[22px] border border-[#E9E5DA] bg-white p-5 shadow-[0_2px_3px_rgba(0,0,0,0.16)] transition hover:-translate-y-1 hover:shadow-md"
                >
                  <div>
                    <Icon
                      size={23}
                      strokeWidth={2}
                      style={{ color: stat.color }}
                    />

                    <h2 className="mt-2 text-2xl font-bold text-[#142D56]">
                      {stat.value}
                    </h2>

                    <p className="mt-1 text-sm text-[#142D56]">
                      {stat.label}
                    </p>
                  </div>
                </article>
              );
            })
          )}
        </section>

        {/* Daily program */}

        <section className="rounded-xl bg-white p-4 shadow-sm sm:p-5">
          <div className="mb-4 flex items-center justify-between gap-3">
            <h2 className="text-base font-bold text-[#142D56]">
              Mon programme du jour
            </h2>

            <Link
              href="/agent/calendar"
              className="flex items-center gap-1 text-[11px] font-medium text-blue-500 transition hover:text-blue-700"
            >
              Voir calendrier
              <ArrowRight size={13} />
            </Link>
          </div>

          <div className="space-y-0">
            {loading ? (
              <p className="py-4 text-sm text-[#687995]">
                Chargement du programme...
              </p>
            ) : program.length === 0 ? (
              <p className="py-4 text-sm text-[#687995]">
                Aucune visite prévue aujourd&apos;hui.
              </p>
            ) : (
              program.map((item) => (
                <div
                  key={item.id}
                  className="flex flex-col gap-3 border-b border-[#DCE3F1] py-3 last:border-b-0 sm:flex-row sm:items-center"
                >
                  {/* Time */}

                  <div className="flex h-10 w-[60px] shrink-0 items-center justify-center rounded-xl bg-[#CFDCF5] text-sm font-bold text-[#142D56]">
                    {item.time}
                  </div>

                  {/* Activity */}

                  <div className="min-w-0 flex-1">
                    <h3 className="text-sm font-semibold text-[#142D56]">
                      {item.title}
                    </h3>

                    <p className="mt-1 text-[10px] text-[#687995]">
                      Client : {item.client}
                    </p>
                  </div>

                  {/* Status */}

                  <div>
                    <span
                      className={`inline-flex rounded-full px-3 py-1 text-[10px] font-medium ${PROGRAM_STATUS_STYLE[item.status]}`}
                    >
                      {item.status}
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        </section>

        {/* Quick actions */}

        <section className="mx-auto max-w-[850px] rounded-xl bg-white p-5 shadow-sm sm:p-6">
          <h2 className="mb-4 text-base font-bold text-[#142D56]">
            Actions rapides
          </h2>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Link
              href="/agent/clients"
              className="flex min-h-[48px] items-center justify-center gap-3 rounded-xl bg-[#CFDCF5] px-4 py-3 text-sm font-medium text-[#142D56] transition hover:bg-[#BDCEEF]"
            >
              <Users size={17} />
              Voir mes clients
            </Link>

            <Link
              href="/agent/calendar"
              className="flex min-h-[48px] items-center justify-center gap-3 rounded-xl border border-[#AAB9D0] bg-white px-4 py-3 text-sm font-medium text-[#142D56] transition hover:bg-[#F1F4F9]"
            >
              <CalendarDays size={17} />
              Planifier une visite
            </Link>
          </div>
        </section>

        <p className="flex items-center justify-center gap-2 text-center text-[10px] text-[#8792A5]">
          <Sparkles size={12} />
          Les recommandations IA ne sont pas disponibles dans cette
          version.
        </p>
      </div>
    </div>
  );
}
