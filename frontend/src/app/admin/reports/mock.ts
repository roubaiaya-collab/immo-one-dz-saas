import type { Report } from "./types";

export let MOCK_REPORTS: Report[] = [
  {
    id: 1,
    property: "[Réf. du bien]",
    reportedBy: "[Nom agent]",
    reason: "[Motif]",
    date: "[j/mm]",
    outcome: null,
  },
  {
    id: 2,
    property: "[Réf. du bien]",
    reportedBy: "[Nom agent]",
    reason: "[Motif]",
    date: "[j/mm]",
    outcome: null,
  },
  {
    id: 3,
    property: "[Réf. du bien]",
    reportedBy: "[Nom agent]",
    reason: "[Motif]",
    date: "[j/mm]",
    outcome: null,
  },
];

export function updateMockReport(
  id: number,
  outcome: "validated" | "removed"
): Report[] {
  MOCK_REPORTS = MOCK_REPORTS.map((report) =>
    report.id === id ? { ...report, outcome } : report
  );

  return MOCK_REPORTS;
}
