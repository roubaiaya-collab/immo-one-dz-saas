"use client";

import Link from "next/link";

import {
  Users,
  CalendarCheck,
  BellRing,
  Sparkles,
  CalendarDays,
  UserRoundPlus,
  ArrowRight,
} from "lucide-react";

import { MOCK_AGENT_DASHBOARD } from "./mock";

const icons = {
  clients: Users,
  visits: CalendarCheck,
  reminders: BellRing,
  recommendations: Sparkles,
};

export default function AgentDashboardPage() {
  const data = MOCK_AGENT_DASHBOARD;

  return (
    <div className="min-h-[calc(100vh-64px)] bg-[#FFFBE8]">

      {/* Welcome section */}

      <section className="bg-[#142D56] px-6 py-7 text-white sm:px-8">

        <p className="mb-3 text-sm font-bold uppercase tracking-wide text-[#CBA45C]">
          Espace Agent
        </p>

        <h1 className="text-2xl font-bold sm:text-[28px]">
          Bonjour, {data.agentName} 👋
        </h1>

        <p className="mt-3 text-sm text-white/90">
          Voici votre activité pour aujourd'hui.
        </p>
      </section>

      {/* Dashboard content */}

      <div className="space-y-5 p-4 sm:p-6">

        {/* Statistics cards */}

        <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">

          {data.stats.map((stat) => {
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
          })}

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

            {data.program.map((item) => (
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
                    {item.location && ` · ${item.location}`}
                  </p>
                </div>

                {/* Status */}

                <div>
                  <span
                    className={`inline-flex rounded-full px-3 py-1 text-[10px] font-medium ${
                      item.status === "Confirmée"
                        ? "bg-[#D5F9CB] text-green-700"
                        : "bg-[#F9CACA] text-red-600"
                    }`}
                  >
                    {item.status}
                  </span>
                </div>

              </div>
            ))}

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
              <UserRoundPlus size={17} />
              Ajouter un client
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

      </div>
    </div>
  );
}