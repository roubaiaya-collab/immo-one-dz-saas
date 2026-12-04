export type Role = "manager" | "agent";

export interface Permission {
  id: string;
  label: string;
  manager: boolean;
  agent: boolean;
}
