"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

import {
  ChevronLeft,
  ChevronRight,
  Plus,
  CalendarDays,
  Clock,
  MapPin,
  User,
  X,
  Check,
  Trash2,
} from "lucide-react";

import {
  getAgentCalendar,
  addAgentVisit,
  updateAgentVisitStatus,
  deleteAgentVisit,
} from "@/lib/api/agent-calendar";

import type {
  AgentVisit,
  VisitStatus,
} from "./types";

const DAYS = [
  "Lundi",
  "Mardi",
  "Mercredi",
  "Jeudi",
  "Vendredi",
  "Samedi",
  "Dimanche",
];

const MONTHS = [
  "Janvier",
  "Février",
  "Mars",
  "Avril",
  "Mai",
  "Juin",
  "Juillet",
  "Août",
  "Septembre",
  "Octobre",
  "Novembre",
  "Décembre",
];

const STATUS_STYLES: Record<VisitStatus, string> = {
  Confirmée: "bg-[#D9F7CC] text-green-700",
  "À confirmer": "bg-red-100 text-red-600",
  Terminée: "bg-blue-100 text-blue-700",
  Annulée: "bg-gray-100 text-gray-500",
};

export default function AgentCalendarPage() {
  const [visits, setVisits] = useState<AgentVisit[]>([]);
  const [loading, setLoading] = useState(true);

  const [currentDate, setCurrentDate] = useState(
    new Date(2026, 10, 1)
  );

  const [selectedDate, setSelectedDate] = useState(
    "2026-11-10"
  );

  const [showModal, setShowModal] = useState(false);

  const [newVisit, setNewVisit] = useState({
    clientName: "",
    propertyTitle: "",
    location: "",
    date: "2026-11-10",
    time: "09:00",
  });

  const loadVisits = useCallback(async () => {
    try {
      const data = await getAgentCalendar();
      setVisits(data.visits);
    } catch (error) {
      console.error("Erreur de chargement des visites :", error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadVisits();
  }, [loadVisits]);

  // Format date as YYYY-MM-DD
  function formatDate(date: Date): string {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");

    return `${year}-${month}-${day}`;
  }

  // Calendar calculations
  const calendarDays = useMemo(() => {
    const year = currentDate.getFullYear();
    const month = currentDate.getMonth();

    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);

    // Monday = 0, Sunday = 6
    const startDay = (firstDay.getDay() + 6) % 7;

    const days = [];

    for (let i = 0; i < startDay; i++) {
      days.push(null);
    }

    for (let day = 1; day <= lastDay.getDate(); day++) {
      days.push(day);
    }

    return days;
  }, [currentDate]);

  // Visits of selected day
  const selectedVisits = useMemo(() => {
    return visits
      .filter((visit) => visit.date === selectedDate)
      .sort((a, b) => a.time.localeCompare(b.time));
  }, [visits, selectedDate]);

  // Number of visits for a day
  function getVisitsCount(day: number): number {
    const date = formatDate(
      new Date(
        currentDate.getFullYear(),
        currentDate.getMonth(),
        day
      )
    );

    return visits.filter((visit) => visit.date === date).length;
  }

  // Change month
  function changeMonth(direction: number) {
    setCurrentDate((previous) => {
      return new Date(
        previous.getFullYear(),
        previous.getMonth() + direction,
        1
      );
    });
  }

  // Add visit
  async function handleAddVisit() {
    if (
      !newVisit.clientName.trim() ||
      !newVisit.propertyTitle.trim() ||
      !newVisit.date ||
      !newVisit.time
    ) {
      alert("Veuillez remplir les champs obligatoires.");
      return;
    }

    try {
      await addAgentVisit({
        ...newVisit,
        status: "À confirmer",
      });

      setSelectedDate(newVisit.date);

      const dateParts = newVisit.date.split("-").map(Number);

      setCurrentDate(
        new Date(dateParts[0], dateParts[1] - 1, 1)
      );

      setNewVisit({
        clientName: "",
        propertyTitle: "",
        location: "",
        date: selectedDate,
        time: "09:00",
      });

      setShowModal(false);

      await loadVisits();
    } catch {
      alert("Impossible d'ajouter la visite.");
    }
  }

  // Confirm visit
  async function handleConfirmVisit(id: number) {
    await updateAgentVisitStatus(id, "Confirmée");
    await loadVisits();
  }

  // Delete visit
  async function handleDeleteVisit(id: number) {
    const confirmed = window.confirm(
      "Voulez-vous vraiment supprimer cette visite ?"
    );

    if (!confirmed) return;

    await deleteAgentVisit(id);
    await loadVisits();
  }

  return (
    <div className="min-h-screen bg-[#F7F7ED]">

      {/* Page Header */}
      <div className="bg-[#142D56] px-6 py-7 md:px-8">
        <h1 className="text-2xl font-bold text-white">
          Calendrier des visites
        </h1>

        <p className="mt-2 text-sm text-white/80">
          Organisez et suivez vos rendez-vous clients.
        </p>
      </div>

      {/* Calendar */}
      <div className="border-b border-gray-300 bg-[#F5F5F5] px-5 py-5 md:px-8">

        {/* Month navigation */}
        <div className="mb-4 flex items-center justify-between border-b border-gray-300 pb-3">

          <h2 className="text-lg font-bold capitalize text-gray-900">
            {MONTHS[currentDate.getMonth()]}{" "}
            {currentDate.getFullYear()}
          </h2>

          <div className="flex items-center gap-3">
            <button
              onClick={() => changeMonth(-1)}
              aria-label="Mois précédent"
              className="rounded-lg p-1 text-[#142D56] transition hover:bg-gray-200"
            >
              <ChevronLeft size={20} />
            </button>

            <button
              onClick={() => changeMonth(1)}
              aria-label="Mois suivant"
              className="rounded-lg p-1 text-[#142D56] transition hover:bg-gray-200"
            >
              <ChevronRight size={20} />
            </button>
          </div>
        </div>

        {/* Days names */}
        <div className="grid grid-cols-7 gap-2">
          {DAYS.map((day) => (
            <div
              key={day}
              className="pb-2 text-center text-[11px] font-semibold text-[#142D56]"
            >
              {day}
            </div>
          ))}
        </div>

        {/* Calendar grid */}
        <div className="grid grid-cols-7 gap-2">

          {calendarDays.map((day, index) => {
            if (day === null) {
              return (
                <div
                  key={`empty-${index}`}
                  className="min-h-[42px]"
                />
              );
            }

            const date = formatDate(
              new Date(
                currentDate.getFullYear(),
                currentDate.getMonth(),
                day
              )
            );

            const isSelected = selectedDate === date;
            const count = getVisitsCount(day);

            return (
              <button
                key={date}
                onClick={() => setSelectedDate(date)}
                className={`relative flex min-h-[42px] flex-col items-center justify-center rounded-xl text-xs font-semibold transition ${
                  isSelected
                    ? "bg-[#CBA45C] text-[#142D56] shadow-sm"
                    : "bg-white text-[#142D56] hover:bg-[#E8EAF0]"
                }`}
              >
                {day}

                {count > 0 && (
                  <span
                    className={`absolute bottom-1 h-1 w-1 rounded-full ${
                      isSelected ? "bg-white" : "bg-[#CBA45C]"
                    }`}
                  />
                )}
              </button>
            );
          })}

        </div>
      </div>

      {/* Visits section */}
      <div>

        {/* Visits title */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E9E1C8] bg-[#FFFBE8] px-6 py-3 md:px-8">

          <h2 className="text-sm font-semibold text-[#142D56]">
            Visites du{" "}
            {new Date(`${selectedDate}T12:00:00`).toLocaleDateString(
              "fr-FR",
              {
                day: "numeric",
                month: "long",
              }
            )}
          </h2>

          <button
            onClick={() => {
              setNewVisit({
                clientName: "",
                propertyTitle: "",
                location: "",
                date: selectedDate,
                time: "09:00",
              });

              setShowModal(true);
            }}
            aria-label="Ajouter une visite"
            className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#CBA45C] text-[#142D56] transition hover:bg-[#B58A3D]"
          >
            <Plus size={21} />
          </button>
        </div>

        {/* Visits list */}
        <div className="px-5 py-5 md:px-8">

          {loading ? (
            <div className="rounded-xl bg-white p-8 text-center text-sm text-gray-500">
              Chargement des visites...
            </div>
          ) : selectedVisits.length === 0 ? (

            <div className="rounded-2xl border border-gray-100 bg-white px-6 py-10 text-center shadow-sm">

              <CalendarDays
                size={38}
                className="mx-auto mb-3 text-[#CBA45C]"
              />

              <h3 className="font-bold text-[#142D56]">
                Aucune visite prévue
              </h3>

              <p className="mt-2 text-sm text-gray-500">
                Aucune visite n'est programmée pour cette journée.
              </p>

              <button
                onClick={() => {
                  setNewVisit({
                    clientName: "",
                    propertyTitle: "",
                    location: "",
                    date: selectedDate,
                    time: "09:00",
                  });

                  setShowModal(true);
                }}
                className="mt-4 rounded-xl bg-[#142D56] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#1d3c70]"
              >
                Ajouter une visite
              </button>

            </div>

          ) : (

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">

              {selectedVisits.map((visit) => (

                <div
                  key={visit.id}
                  className="rounded-2xl border border-gray-100 bg-white p-4 shadow-sm transition hover:shadow-md"
                >

                  {/* Visit top */}
                  <div className="flex items-start justify-between gap-3">

                    <div>
                      <h3 className="flex items-center gap-2 text-base font-bold text-gray-900">
                        <Clock
                          size={17}
                          className="text-[#CBA45C]"
                        />
                        {visit.time} – {visit.clientName}
                      </h3>

                      <p className="mt-2 text-xs text-gray-500">
                        {visit.propertyTitle}
                      </p>

                      <p className="mt-1 flex items-center gap-1 text-xs text-gray-500">
                        <MapPin size={12} />
                        {visit.location || "Localisation non précisée"}
                      </p>
                    </div>

                    <span
                      className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold ${
                        STATUS_STYLES[visit.status]
                      }`}
                    >
                      {visit.status}
                    </span>

                  </div>

                  {/* Visit actions */}
                  <div className="mt-4 flex flex-wrap items-center justify-end gap-2 border-t border-gray-100 pt-3">

                    {visit.status === "À confirmer" && (
                      <button
                        onClick={() => handleConfirmVisit(visit.id)}
                        className="flex items-center gap-1 rounded-lg bg-green-50 px-3 py-2 text-xs font-semibold text-green-700 hover:bg-green-100"
                      >
                        <Check size={14} />
                        Confirmer
                      </button>
                    )}

                    {visit.status === "Confirmée" && (
                      <button
                        onClick={() =>
                          updateAgentVisitStatus(
                            visit.id,
                            "Terminée"
                          ).then(loadVisits)
                        }
                        className="rounded-lg bg-blue-50 px-3 py-2 text-xs font-semibold text-blue-700 hover:bg-blue-100"
                      >
                        Terminer la visite
                      </button>
                    )}

                    <button
                      onClick={() => handleDeleteVisit(visit.id)}
                      aria-label="Supprimer la visite"
                      className="rounded-lg p-2 text-gray-400 transition hover:bg-red-50 hover:text-red-600"
                    >
                      <Trash2 size={16} />
                    </button>

                  </div>

                </div>

              ))}

            </div>

          )}

        </div>
      </div>

      {/* Add Visit Modal */}
      {showModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-[#142D56]/50 p-4 backdrop-blur-sm">

          <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl md:p-8">

            {/* Modal header */}
            <div className="mb-7 flex items-center justify-between">

              <div>
                <h2 className="text-2xl font-bold text-[#142D56]">
                  Ajouter une visite
                </h2>

                <p className="mt-1 text-sm text-gray-500">
                  Planifiez un nouveau rendez-vous client.
                </p>
              </div>

              <button
                onClick={() => setShowModal(false)}
                className="rounded-lg p-2 text-gray-500 hover:bg-gray-100"
              >
                <X size={22} />
              </button>

            </div>

            {/* Form */}
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">

              <div className="sm:col-span-2">
                <label className="mb-2 block text-sm font-semibold text-[#142D56]">
                  Nom du client *
                </label>

                <input
                  type="text"
                  value={newVisit.clientName}
                  onChange={(e) =>
                    setNewVisit({
                      ...newVisit,
                      clientName: e.target.value,
                    })
                  }
                  placeholder="Ex : Sarah Benali"
                  className="w-full rounded-xl border border-gray-200 px-4 py-3 text-sm text-[#142D56] outline-none focus:border-[#CBA45C]"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="mb-2 block text-sm font-semibold text-[#142D56]">
                  Bien immobilier *
                </label>

                <input
                  type="text"
                  value={newVisit.propertyTitle}
                  onChange={(e) =>
                    setNewVisit({
                      ...newVisit,
                      propertyTitle: e.target.value,
                    })
                  }
                  placeholder="Ex : Appartement F3"
                  className="w-full rounded-xl border border-gray-200 px-4 py-3 text-sm text-[#142D56] outline-none focus:border-[#CBA45C]"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="mb-2 block text-sm font-semibold text-[#142D56]">
                  Localisation
                </label>

                <input
                  type="text"
                  value={newVisit.location}
                  onChange={(e) =>
                    setNewVisit({
                      ...newVisit,
                      location: e.target.value,
                    })
                  }
                  placeholder="Ex : Hydra, Alger"
                  className="w-full rounded-xl border border-gray-200 px-4 py-3 text-sm text-[#142D56] outline-none focus:border-[#CBA45C]"
                />
              </div>

              <div>
                <label className="mb-2 block text-sm font-semibold text-[#142D56]">
                  Date *
                </label>

                <input
                  type="date"
                  value={newVisit.date}
                  onChange={(e) =>
                    setNewVisit({
                      ...newVisit,
                      date: e.target.value,
                    })
                  }
                  className="w-full rounded-xl border border-gray-200 px-4 py-3 text-sm text-[#142D56] outline-none focus:border-[#CBA45C]"
                />
              </div>

              <div>
                <label className="mb-2 block text-sm font-semibold text-[#142D56]">
                  Heure *
                </label>

                <input
                  type="time"
                  value={newVisit.time}
                  onChange={(e) =>
                    setNewVisit({
                      ...newVisit,
                      time: e.target.value,
                    })
                  }
                  className="w-full rounded-xl border border-gray-200 px-4 py-3 text-sm text-[#142D56] outline-none focus:border-[#CBA45C]"
                />
              </div>

            </div>

            {/* Modal actions */}
            <div className="mt-8 flex justify-end gap-3 border-t border-gray-100 pt-5">

              <button
                onClick={() => setShowModal(false)}
                className="rounded-xl border border-gray-200 px-5 py-3 text-sm font-semibold text-gray-600 hover:bg-gray-50"
              >
                Annuler
              </button>

              <button
                onClick={handleAddVisit}
                className="rounded-xl bg-[#142D56] px-6 py-3 text-sm font-semibold text-white transition hover:bg-[#1d3c70]"
              >
                Ajouter
              </button>

            </div>

          </div>
        </div>
      )}

    </div>
  );
}