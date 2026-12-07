export type AccountStatus = "active" | "inactive";

export interface AgentProfile {
  id: string;
  matricule: string;
  fullName: string;
  email: string;
  phone: string;
  address: string;
  role: string;
  joinedAt: string; // ISO date
  bio: string;
  avatarUrl: string;
  status: AccountStatus;
}

export type UpdateProfilePayload = Pick<
  AgentProfile,
  "fullName" | "email" | "phone" | "address" | "bio"
>;