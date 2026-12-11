import { mockProfile } from "@/app/agent/profile/mock";
import type {
  AgentProfile,
  UpdateProfilePayload,
} from "@/app/agent/profile/types";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000/api";
const USE_MOCK = process.env.NEXT_PUBLIC_USE_MOCK !== "false";

export const AVATAR_MAX_SIZE = 3 * 1024 * 1024; // 3 MB
export const AVATAR_TYPES = ["image/jpeg", "image/png"];

const wait = (ms = 400) => new Promise((r) => setTimeout(r, ms));

// Copie en mémoire pour que le mock se comporte comme une vraie API
let mockDb: AgentProfile = { ...mockProfile };

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_URL}${path}`, {
    credentials: "include",
    ...init,
    headers: {
      ...(init?.body instanceof FormData
        ? {}
        : { "Content-Type": "application/json" }),
      ...init?.headers,
    },
  });
  if (!res.ok) {
    throw new Error(`Erreur ${res.status} : ${await res.text()}`);
  }
  return res.json() as Promise<T>;
}

export async function getProfile(): Promise<AgentProfile> {
  if (USE_MOCK) {
    await wait();
    return { ...mockDb };
  }
  return request<AgentProfile>("/agent/profile");
}

export async function updateProfile(
  payload: UpdateProfilePayload
): Promise<AgentProfile> {
  if (USE_MOCK) {
    await wait();
    mockDb = { ...mockDb, ...payload };
    return { ...mockDb };
  }
  return request<AgentProfile>("/agent/profile", {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export async function uploadAvatar(file: File): Promise<AgentProfile> {
  if (!AVATAR_TYPES.includes(file.type)) {
    throw new Error("Format non supporté (JPG ou PNG uniquement).");
  }
  if (file.size > AVATAR_MAX_SIZE) {
    throw new Error("La photo ne doit pas dépasser 3 MB.");
  }

  if (USE_MOCK) {
    await wait();
    mockDb = { ...mockDb, avatarUrl: URL.createObjectURL(file) };
    return { ...mockDb };
  }

  const form = new FormData();
  form.append("avatar", file);
  return request<AgentProfile>("/agent/profile/avatar", {
    method: "POST",
    body: form,
  });
}