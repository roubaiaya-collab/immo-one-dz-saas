export type Tab = "pending" | "treated";

export type Outcome = "validated" | "removed";

export interface Report {
  id: number;
  property: string;
  reportedBy: string;
  reason: string;
  date: string;
  outcome: Outcome | null;
}
