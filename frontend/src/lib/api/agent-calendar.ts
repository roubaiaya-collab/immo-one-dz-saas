import { MOCK_AGENT_CALENDAR } from "@/app/agent/calendar/mock";

import type {
  AgentVisit,
  VisitStatus,
  AgentCalendarData,
} from "@/app/agent/calendar/types";

const USE_MOCK = true;

const STORAGE_KEY = "immo_one_agent_calendar";

function getSavedVisits(): AgentVisit[] {
  if (typeof window === "undefined") {
    return MOCK_AGENT_CALENDAR.visits;
  }

  const saved = localStorage.getItem(STORAGE_KEY);

  if (!saved) {
    return MOCK_AGENT_CALENDAR.visits;
  }

  try {
    return JSON.parse(saved) as AgentVisit[];
  } catch {
    return MOCK_AGENT_CALENDAR.visits;
  }
}

function saveVisits(visits: AgentVisit[]) {
  if (typeof window !== "undefined") {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(visits));
  }
}

export async function getAgentCalendar(): Promise<AgentCalendarData> {
  if (USE_MOCK) {
    return {
      visits: getSavedVisits(),
    };
  }

  throw new Error("API non configurée.");
}

export async function addAgentVisit(
  visit: Omit<AgentVisit, "id">
): Promise<void> {
  const visits = getSavedVisits();

  const newVisit: AgentVisit = {
    ...visit,
    id: Date.now(),
  };

  saveVisits([...visits, newVisit]);
}

export async function updateAgentVisitStatus(
  id: number,
  status: VisitStatus
): Promise<void> {
  const visits = getSavedVisits();

  const updatedVisits = visits.map((visit) =>
    visit.id === id
      ? { ...visit, status }
      : visit
  );

  saveVisits(updatedVisits);
}

export async function deleteAgentVisit(id: number): Promise<void> {
  const visits = getSavedVisits();

  saveVisits(visits.filter((visit) => visit.id !== id));
}