"use client";

import { useEffect, useState } from "react";

import type {
  Tab,
  Outcome,
  Report,
} from "./types";

import {
  getReports,
  treatReport,
} from "@/lib/api/reports";

const OUTCOME_LABEL: Record<Outcome, string> = {
  validated: "Validé",
  removed: "Retiré",
};

export default function ReportsPage() {
  const [reports, setReports] = useState<Report[]>([]);
  const [tab, setTab] = useState<Tab>("pending");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [processingId, setProcessingId] = useState<number | null>(null);

  useEffect(() => {
    async function loadReports() {
      try {
        setLoading(true);
        const data = await getReports();
        setReports(data);
      } catch {
        setError("Impossible de charger les signalements.");
      } finally {
        setLoading(false);
      }
    }

    loadReports();
  }, []);

  const visibleReports = reports.filter((report) =>
    tab === "pending"
      ? report.outcome === null
      : report.outcome !== null
  );

  function handleView(report: Report) {
    console.log("Voir le signalement :", report.id);
    console.log("Annonce :", report.property);

    alert(
      `Détails du signalement\n\nAnnonce : ${report.property}\nSignalé par : ${report.reportedBy}\nMotif : ${report.reason}\nDate : ${report.date}`
    );
  }

  async function handleTreat(id: number, outcome: Outcome) {
    try {
      setProcessingId(id);
      setError("");

      const updatedReports = await treatReport(id, outcome);

      setReports(updatedReports);
    } catch {
      setError("Une erreur est survenue lors du traitement.");
    } finally {
      setProcessingId(null);
    }
  }

  const tabBase =
    "h-[25px] rounded-full border px-[13px] text-[8px] transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B58A3D]";

  const actionBtn =
    "h-[26px] rounded-full border border-[#B58A3D] bg-white px-[11px] text-[8px] text-[#142D56] transition hover:bg-[#F7F2E8] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B58A3D] disabled:cursor-not-allowed disabled:opacity-50";

  return (
    <div className="min-h-[calc(100vh-72px)] bg-[#F7F7ED] px-5 pb-10 pt-5 md:px-5">

      {/* Page heading */}

      <div className="mb-4">
        <h1 className="text-[22px] font-bold leading-tight text-[#142D56]">
          Signalements
        </h1>

        <p className="mt-1 text-[9px] text-[#687995]">
          Traitez les annonces signalées par vos agents
        </p>
      </div>

      {/* Tabs */}

      <div className="mb-3 flex gap-2" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={tab === "pending"}
          onClick={() => setTab("pending")}
          className={`${tabBase} ${
            tab === "pending"
              ? "border-[#142D56] bg-[#142D56] text-white"
              : "border-[#B58A3D] bg-white text-[#142D56] hover:bg-[#F7F2E8]"
          }`}
        >
          En attente
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={tab === "treated"}
          onClick={() => setTab("treated")}
          className={`${tabBase} ${
            tab === "treated"
              ? "border-[#142D56] bg-[#142D56] text-white"
              : "border-[#B58A3D] bg-white text-[#142D56] hover:bg-[#F7F2E8]"
          }`}
        >
          Traités
        </button>
      </div>

      {/* Error message */}

      {error && (
        <p className="mb-3 rounded-lg bg-red-50 p-2 text-[10px] text-red-600">
          {error}
        </p>
      )}

      {/* Table card */}

      <section className="overflow-x-auto rounded-xl bg-white p-4 shadow-[0_2px_7px_rgba(0,0,0,0.10)] md:p-[11px]">

        <table className="w-full min-w-[640px] border-collapse text-[7px] text-[#142D56]">

          <thead>
            <tr className="bg-[#B58A3D]">
              <th className="h-[22px] rounded-l-[4px] px-[4px] text-left font-normal">
                Annonce
              </th>

              <th className="h-[22px] px-[4px] text-left font-normal">
                Signalé par
              </th>

              <th className="h-[22px] px-[4px] text-left font-normal">
                Motif
              </th>

              <th className="h-[22px] px-[4px] text-left font-normal">
                Date
              </th>

              <th className="h-[22px] px-[4px] text-left font-normal">
                Statut
              </th>

              <th className="h-[22px] rounded-r-[4px] px-[4px] text-left font-normal">
                Actions
              </th>
            </tr>
          </thead>

          <tbody>

            {loading && (
              <tr>
                <td colSpan={6} className="h-[38px] px-[4px] text-[#687995]">
                  Chargement des signalements...
                </td>
              </tr>
            )}

            {!loading && visibleReports.length === 0 && (
              <tr>
                <td colSpan={6} className="h-[38px] px-[4px] text-[#687995]">
                  Aucun signalement.
                </td>
              </tr>
            )}

            {!loading && visibleReports.map((report) => (
              <tr key={report.id}>

                <td className="h-[38px] border-b border-[#E6E6E6] px-[4px]">
                  {report.property}
                </td>

                <td className="h-[38px] border-b border-[#E6E6E6] px-[4px]">
                  {report.reportedBy}
                </td>

                <td className="h-[38px] border-b border-[#E6E6E6] px-[4px]">
                  {report.reason}
                </td>

                <td className="h-[38px] border-b border-[#E6E6E6] px-[4px]">
                  {report.date}
                </td>

                <td className="h-[38px] border-b border-[#E6E6E6] px-[4px]">
                  <span className="inline-block rounded-full bg-[#EADFC3] px-[8px] py-[3px] text-[7px]">
                    {report.outcome
                      ? OUTCOME_LABEL[report.outcome]
                      : "En attente"}
                  </span>
                </td>

                <td className="h-[38px] border-b border-[#E6E6E6] px-[4px]">
                  <div className="flex gap-[6px]">

                    <button
                      type="button"
                      onClick={() => handleView(report)}
                      className={actionBtn}
                    >
                      Voir
                    </button>

                    {report.outcome === null && (
                      <>
                        <button
                          type="button"
                          onClick={() => handleTreat(report.id, "validated")}
                          disabled={processingId === report.id}
                          className={actionBtn}
                        >
                          Valider
                        </button>

                        <button
                          type="button"
                          onClick={() => handleTreat(report.id, "removed")}
                          disabled={processingId === report.id}
                          className={actionBtn}
                        >
                          Retirer
                        </button>
                      </>
                    )}

                  </div>
                </td>

              </tr>
            ))}

          </tbody>

        </table>

      </section>

    </div>
  );
}
