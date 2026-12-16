import { bffRequest } from "./bff-client";

export type CommercialStatus =
  | "new"
  | "contacted"
  | "interested"
  | "visit_scheduled"
  | "negotiation";

export interface MatchingRecommendation {
  id: string;
  clientId: string;
  propertyId: string;
  score: number | null;
  compatibilityState: string;
  inactiveReason: string | null;
  commercialStatus: string;
  isConverted: boolean;
  convertedAt: string | null;
  lastCalculatedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface MatchingHistoryEntry {
  id: string;
  eventType: string;
  previousCompatibilityState: string | null;
  newCompatibilityState: string | null;
  previousCommercialStatus: string | null;
  newCommercialStatus: string | null;
  actorType: string;
  reasonCode: string | null;
  comment: string | null;
  scoreBefore: string | null;
  scoreAfter: string | null;
  exclusionId: string | null;
  createdAt: string;
}

export interface MatchingRecommendationDetail {
  recommendation: MatchingRecommendation;
  history: MatchingHistoryEntry[];
}

export interface MatchingExclusion {
  id: string;
  clientId: string;
  propertyId: string;
  reasonId: string;
  reasonLabel: string;
  comment: string | null;
  status: string;
  excludedAt: string | null;
  cancelledAt: string | null;
}

export interface MatchingReason {
  id: string;
  label: string;
  reasonType: string;
  isSystem: boolean;
}

export interface MatchingRecommendationsPage {
  count: number;
  results: MatchingRecommendation[];
}

export interface MatchingListFilters {
  client_id?: string;
  property_id?: string;
  compatibility_state?: "active" | "inactive";
  commercial_status?: CommercialStatus;
  is_converted?: boolean;
  page?: number;
  page_size?: number;
}

function queryString(filters: MatchingListFilters): string {
  const params = new URLSearchParams();

  for (const [key, value] of Object.entries(filters)) {
    if (value === undefined || value === null || value === "") continue;
    params.set(key, String(value));
  }

  const search = params.toString();
  return search ? `?${search}` : "";
}

export async function getMatchingRecommendations(
  filters: MatchingListFilters = {},
): Promise<MatchingRecommendationsPage> {
  return bffRequest<MatchingRecommendationsPage>(
    `/api/matching/recommendations${queryString(filters)}`,
  );
}

export async function getMatchingRecommendation(
  id: string,
): Promise<MatchingRecommendationDetail> {
  return bffRequest<MatchingRecommendationDetail>(
    `/api/matching/recommendations/${encodeURIComponent(id)}`,
  );
}

export async function updateMatchingCommercialStatus(
  id: string,
  commercialStatus: CommercialStatus,
): Promise<MatchingRecommendation> {
  return bffRequest<MatchingRecommendation>(
    `/api/matching/recommendations/${encodeURIComponent(id)}/status`,
    {
      method: "PATCH",
      body: JSON.stringify({ commercial_status: commercialStatus }),
    },
  );
}

export async function convertMatchingRecommendation(
  id: string,
): Promise<MatchingRecommendation> {
  return bffRequest<MatchingRecommendation>(
    `/api/matching/recommendations/${encodeURIComponent(id)}/convert`,
    { method: "POST" },
  );
}

export async function rejectMatchingRecommendation(
  id: string,
  reasonId: string,
  comment: string,
): Promise<{
  recommendation: MatchingRecommendation;
  exclusion: MatchingExclusion;
}> {
  return bffRequest<{
    recommendation: MatchingRecommendation;
    exclusion: MatchingExclusion;
  }>(`/api/matching/recommendations/${encodeURIComponent(id)}/reject`, {
    method: "POST",
    body: JSON.stringify({
      reason_id: reasonId,
      ...(comment.trim() ? { comment } : {}),
    }),
  });
}

export async function cancelMatchingExclusion(
  exclusionId: string,
): Promise<MatchingExclusion> {
  return bffRequest<MatchingExclusion>(
    `/api/matching/exclusions/${encodeURIComponent(exclusionId)}/cancel`,
    { method: "POST" },
  );
}

export async function getMatchingRejectionReasons(): Promise<
  MatchingReason[]
> {
  return bffRequest<MatchingReason[]>("/api/matching/rejection-reasons");
}

/**
 * Exclusion encore active déduite de l'historique chronologique : le dernier
 * événement d'exclusion est un rejet (et non une annulation).
 */
export function activeExclusionId(
  history: MatchingHistoryEntry[],
): string | null {
  let active: string | null = null;

  for (const entry of history) {
    if (!entry.exclusionId) continue;
    if (entry.eventType === "property_rejected") {
      active = entry.exclusionId;
    } else if (entry.eventType === "exclusion_cancelled") {
      if (active === entry.exclusionId) active = null;
    }
  }

  return active;
}
