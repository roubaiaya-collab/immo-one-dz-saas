"use client";

import { useCallback, useEffect, useState } from "react";

import {
  Sparkles,
  MapPin,
  BedDouble,
  Maximize,
  Check,
  X,
  RefreshCw,
} from "lucide-react";

import {
  getAgentRecommendations,
  proposeRecommendation,
  rejectRecommendation,
} from "@/lib/api/agent-recommendations";

import type {
  AgentRecommendation,
} from "./types";

export default function AgentRecommendationsPage() {
  const [recommendations, setRecommendations] = useState<
    AgentRecommendation[]
  >([]);

  const [loading, setLoading] = useState(true);

  const [error, setError] = useState("");

  const [processingId, setProcessingId] = useState<number | null>(null);

  const loadRecommendations = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const data = await getAgentRecommendations();

      setRecommendations(data.recommendations);
    } catch {
      setError("Impossible de charger les recommandations.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadRecommendations();
  }, [loadRecommendations]);

  async function handlePropose(id: number) {
    try {
      setProcessingId(id);

      await proposeRecommendation(id);

      await loadRecommendations();
    } catch {
      setError("Une erreur est survenue.");
    } finally {
      setProcessingId(null);
    }
  }

  async function handleReject(id: number) {
    try {
      setProcessingId(id);

      await rejectRecommendation(id);

      await loadRecommendations();
    } catch {
      setError("Une erreur est survenue.");
    } finally {
      setProcessingId(null);
    }
  }

  return (
    <div className="min-h-screen bg-[#F7F7ED]">

      {/* Page Header */}
      <div className="bg-[#142D56] px-6 py-7 md:px-8">
        <h1 className="text-2xl font-bold text-white">
          Recommandations IA
        </h1>

        <p className="mt-2 text-sm text-white/80">
          Des biens correspondant aux besoins de vos clients.
        </p>
      </div>

      {/* Main Content */}
      <div className="px-5 py-6 md:px-8">

        {/* Section Header */}
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">

          <div className="flex items-center gap-2">
            <Sparkles
              size={21}
              className="text-[#B58A3D]"
            />

            <h2 className="text-xl font-bold text-[#142D56]">
              Suggestions disponibles
            </h2>
          </div>

          <span className="rounded-full bg-[#D9F7CC] px-4 py-2 text-sm font-semibold text-green-700">
            {recommendations.length} nouvelles
          </span>

        </div>

        {/* Error */}
        {error && (
          <div className="mb-4 rounded-xl bg-red-50 p-4 text-sm text-red-600">
            {error}
          </div>
        )}

        {/* Loading */}
        {loading ? (
          <div className="flex flex-col items-center justify-center rounded-2xl bg-white py-16">
            <RefreshCw
              size={30}
              className="animate-spin text-[#B58A3D]"
            />

            <p className="mt-3 text-sm text-gray-500">
              Chargement des recommandations...
            </p>
          </div>
        ) : recommendations.length === 0 ? (

          /* Empty State */
          <div className="rounded-2xl bg-white px-6 py-16 text-center shadow-sm">

            <Sparkles
              size={42}
              className="mx-auto text-[#CBA45C]"
            />

            <h3 className="mt-4 text-lg font-bold text-[#142D56]">
              Aucune suggestion disponible
            </h3>

            <p className="mt-2 text-sm text-gray-500">
              Les nouvelles recommandations apparaîtront ici.
            </p>

          </div>

        ) : (

          /* Recommendations Grid */
          <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">

            {recommendations.map((item) => {
              const isProposed = item.status === "Proposée";

              const isProcessing = processingId === item.id;

              return (
                <article
                  key={item.id}
                  className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm transition hover:shadow-md"
                >

                  {/* Card Header */}
                  <div className="flex items-center justify-between gap-3 px-4 pb-3 pt-4">

                    <h3 className="truncate text-sm font-semibold text-[#142D56]">
                      Pour {item.clientName}
                    </h3>

                    <span className="shrink-0 rounded-full bg-[#D9F7CC] px-3 py-1 text-xs font-bold text-green-700">
                      {item.matchPercentage}% match
                    </span>

                  </div>

                  {/* Property Image */}
                  <div className="mx-4 overflow-hidden rounded-xl">
                    <img
                      src={item.image}
                      alt={item.propertyTitle}
                      className="h-[190px] w-full object-cover transition duration-500 hover:scale-105"
                    />
                  </div>

                  {/* Property Information */}
                  <div className="p-4">

                    <h4 className="text-sm font-semibold text-gray-800">
                      {item.propertyTitle}
                    </h4>

                    <p className="mt-2 text-lg font-bold text-[#142D56]">
                      {item.price.toLocaleString("fr-FR")} DA
                    </p>

                    {/* Specifications */}
                    <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-gray-500">

                      <span className="flex items-center gap-1">
                        <BedDouble size={14} />
                        {item.rooms} pièces
                      </span>

                      <span className="flex items-center gap-1">
                        <Maximize size={14} />
                        {item.surface} m²
                      </span>

                      <span className="flex items-center gap-1">
                        <MapPin size={14} />
                        {item.location}
                      </span>

                    </div>

                    {/* AI Match Explanation */}
                    <div className="mt-4 rounded-xl bg-[#DFECDD] p-3">

                      <p className="flex items-center gap-2 text-xs font-bold text-green-800">
                        <Sparkles size={14} />
                        Correspondance avec la demande
                      </p>

                      <p className="mt-1 text-xs leading-relaxed text-green-800/80">
                        {item.explanation}
                      </p>

                    </div>

                    {/* Actions */}
                    <div className="mt-4 grid grid-cols-2 gap-3">

                      <button
                        onClick={() => handlePropose(item.id)}
                        disabled={isProposed || isProcessing}
                        className={`flex items-center justify-center gap-2 rounded-xl px-3 py-3 text-xs font-bold transition disabled:cursor-not-allowed ${
                          isProposed
                            ? "bg-green-100 text-green-700"
                            : "bg-[#CBA45C] text-[#142D56] hover:bg-[#B58A3D]"
                        }`}
                      >
                        {isProposed ? (
                          <>
                            <Check size={15} />
                            Proposée au client
                          </>
                        ) : isProcessing ? (
                          "Traitement..."
                        ) : (
                          "Proposer au client"
                        )}
                      </button>

                      <button
                        onClick={() => handleReject(item.id)}
                        disabled={isProposed || isProcessing}
                        className="flex items-center justify-center gap-2 rounded-xl border border-gray-200 px-3 py-3 text-xs font-bold text-[#142D56] transition hover:border-red-300 hover:bg-red-50 hover:text-red-600 disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        <X size={15} />
                        Rejeter
                      </button>

                    </div>

                  </div>
                </article>
              );
            })}

          </div>
        )}

      </div>
    </div>
  );
}