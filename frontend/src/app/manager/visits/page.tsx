"use client";

import { useEffect, useState } from "react";
import { X, Clock, MapPin, User } from "lucide-react";

import { getVisitsCalendarData } from "@/lib/api/visits";

import type {
  CalendarEvent,
  VisitsCalendarData,
} from "./types";

const DAYS = [
  { label: "Dim.", date: "8" },
  { label: "Lun.", date: "9" },
  { label: "Mar.", date: "10" },
  { label: "Mer.", date: "11" },
  { label: "Jeu.", date: "12" },
];

const HOURS = [9, 10, 11, 12, 13, 14, 15, 16];

const HOUR_HEIGHT = 50;

function eventColor(color: CalendarEvent["color"]) {
  switch (color) {
    case "navy":
      return "bg-[#142D56] text-white";

    case "gold":
      return "bg-[#CBA557] text-white";

    case "green":
      return "bg-[#2EC653] text-white";

    default:
      return "bg-gray-300 text-white";
  }
}

function dotColor(color: "navy" | "gold" | "green") {
  switch (color) {
    case "navy":
      return "bg-[#142D56]";

    case "gold":
      return "bg-[#CBA557]";

    case "green":
      return "bg-[#2EC653]";

    default:
      return "bg-gray-400";
  }
}

export default function VisitsPage() {
  const [data, setData] = useState<VisitsCalendarData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedEvent, setSelectedEvent] =
    useState<CalendarEvent | null>(null);

  useEffect(() => {
    async function loadData() {
      try {
        const result = await getVisitsCalendarData();
        setData(result);
      } catch {
        setError("Impossible de charger le calendrier.");
      } finally {
        setLoading(false);
      }
    }

    loadData();
  }, []);

  if (loading) {
    return (
      <div className="flex min-h-[400px] items-center justify-center">
        <p className="text-sm text-[#687995]">
          Chargement du calendrier...
        </p>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="rounded-lg bg-white p-6 text-center text-sm text-red-500">
        {error || "Aucune donnée disponible."}
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FFFBE8] px-4 py-5 md:px-6">

      {/* Header */}
      <div className="mb-5 flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-black">
            Visites et calendrier
          </h1>

          <p className="text-[10px] text-[#687995]">
            Calendrier partagé : visites, rendez-vous et relances · 8 - 12 nov. 2026.
          </p>
        </div>

        <span className="rounded-full bg-[#142D56] px-5 py-1 text-xs text-white">
          Manager
        </span>
      </div>

      {/* Main Layout */}
      <div className="grid grid-cols-1 gap-3 xl:grid-cols-[1fr_165px]">

        {/* Calendar */}
        <div className="overflow-hidden rounded-md border border-[#E9E5D6] bg-[#F7F7ED] shadow-sm">

          {/* Days Header */}
          <div className="grid grid-cols-[35px_repeat(5,minmax(95px,1fr))] border-b border-[#E8E8DE]">

            <div />

            {DAYS.map((day) => (
              <div
                key={day.date}
                className="py-3 text-center text-[9px] font-semibold text-[#142D56]"
              >
                {day.label} {day.date}
              </div>
            ))}
          </div>

          {/* Calendar Grid */}
          <div className="overflow-x-auto">
            <div className="min-w-[530px]">

              <div className="relative grid grid-cols-[35px_repeat(5,minmax(95px,1fr))]">

                {/* Hours */}
                <div>
                  {HOURS.map((hour) => (
                    <div
                      key={hour}
                      className="flex items-start justify-center border-b border-[#E8E8DE] pt-1 text-[8px] text-[#687995]"
                      style={{ height: HOUR_HEIGHT }}
                    >
                      {`${hour}:00`}
                    </div>
                  ))}
                </div>

                {/* Days Columns */}
                {DAYS.map((day, dayIndex) => (
                  <div
                    key={day.date}
                    className="relative border-l border-[#E8E8DE]"
                    style={{
                      height: HOUR_HEIGHT * HOURS.length,
                    }}
                  >
                    {/* Hour Lines */}
                    {HOURS.map((hour) => (
                      <div
                        key={hour}
                        className="absolute left-0 right-0 border-b border-[#E8E8DE]"
                        style={{
                          top: (hour - 9) * HOUR_HEIGHT,
                          height: HOUR_HEIGHT,
                        }}
                      />
                    ))}

                    {/* Events */}
                    {data.events
                      .filter((event) => event.day === dayIndex)
                      .map((event) => {
                        const top =
                          (event.startHour - 9) * HOUR_HEIGHT +
                          (event.startMinute / 60) * HOUR_HEIGHT;

                        const height = event.duration * HOUR_HEIGHT;

                        return (
                          <button
                            key={event.id}
                            type="button"
                            onClick={() => setSelectedEvent(event)}
                            className={`absolute left-[4px] right-[4px] z-10 overflow-hidden rounded-[4px] p-1 text-left transition hover:brightness-95 ${eventColor(
                              event.color
                            )}`}
                            style={{
                              top,
                              height,
                            }}
                          >
                            <span className="block text-[8px] font-semibold">
                              {event.title}
                            </span>

                            <span className="mt-1 block text-[7px] opacity-90">
                              {event.subtitle}
                            </span>
                          </button>
                        );
                      })}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Upcoming Events */}
        <div className="rounded-md border border-[#E9E5D6] bg-[#F7F7ED] p-3 shadow-sm">

          <h2 className="mb-4 text-xs font-bold text-[#142D56]">
            À venir
          </h2>

          <div className="flex flex-col gap-7">
            {data.upcoming.map((event) => (
              <div
                key={event.id}
                className="flex items-start gap-2"
              >
                <span
                  className={`mt-1 h-2 w-2 shrink-0 rounded-full ${dotColor(
                    event.color
                  )}`}
                />

                <div>
                  <p className="text-[9px] font-medium text-[#333333]">
                    {event.title}
                  </p>

                  <p className="mt-1 text-[8px] text-[#8993A3]">
                    {event.time}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>

      </div>

      {/* Event Details Modal */}
      {selectedEvent && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4"
          onClick={() => setSelectedEvent(null)}
        >
          <div
            className="w-full max-w-sm rounded-lg bg-white p-5 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-bold text-[#142D56]">
                Détails du rendez-vous
              </h2>

              <button
                type="button"
                onClick={() => setSelectedEvent(null)}
                className="rounded-full p-1 text-gray-500 hover:bg-gray-100"
              >
                <X size={18} />
              </button>
            </div>

            <h3 className="mb-3 text-lg font-semibold text-[#142D56]">
              {selectedEvent.title}
            </h3>

            <div className="space-y-3 text-sm text-[#687995]">

              <div className="flex items-center gap-2">
                <Clock size={15} />
                {DAYS[selectedEvent.day].label}{" "}
                {DAYS[selectedEvent.day].date} nov. 2026 ·{" "}
                {String(selectedEvent.startHour).padStart(2, "0")}:
                {String(selectedEvent.startMinute).padStart(2, "0")}
              </div>

              {selectedEvent.location && (
                <div className="flex items-center gap-2">
                  <MapPin size={15} />
                  {selectedEvent.location}
                </div>
              )}

              {selectedEvent.client && (
                <div className="flex items-center gap-2">
                  <User size={15} />
                  {selectedEvent.client}
                </div>
              )}

              <p>
                Type : {selectedEvent.type}
              </p>
            </div>

            <button
              type="button"
              onClick={() => setSelectedEvent(null)}
              className="mt-5 w-full rounded-md bg-[#142D56] py-2 text-sm text-white hover:bg-[#203D6D]"
            >
              Fermer
            </button>
          </div>
        </div>
      )}

    </div>
  );
}