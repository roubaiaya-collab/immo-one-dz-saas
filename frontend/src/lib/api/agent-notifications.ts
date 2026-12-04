import { MOCK_AGENT_NOTIFICATIONS } from "@/app/agent/notifications/mock";

import type {
  AgentNotification,
  AgentNotificationsData,
} from "@/app/agent/notifications/types";

const USE_MOCK = true;
const API_URL = process.env.NEXT_PUBLIC_API_URL;

const STORAGE_KEY = "immo_one_agent_notifications";

async function request<T>(
  path: string,
  options?: RequestInit
): Promise<T> {
  if (!API_URL) {
    throw new Error("API URL non configurée.");
  }

  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      ...options?.headers,
    },
    cache: "no-store",
  });

  if (!response.ok) {
    throw new Error(`Erreur API : ${response.status}`);
  }

  return response.json() as Promise<T>;
}

// Récupérer les notifications
export async function getAgentNotifications(): Promise<AgentNotificationsData> {
  if (USE_MOCK) {
    const notifications = getStoredNotifications();

    return {
      notifications,
      total: notifications.length,
      unread: notifications.filter((n) => !n.read).length,
    };
  }

  return request<AgentNotificationsData>("/agent/notifications");
}

// Récupérer les notifications depuis localStorage
function getStoredNotifications(): AgentNotification[] {
  if (typeof window === "undefined") {
    return MOCK_AGENT_NOTIFICATIONS;
  }

  const saved = localStorage.getItem(STORAGE_KEY);

  if (!saved) {
    return MOCK_AGENT_NOTIFICATIONS;
  }

  try {
    return JSON.parse(saved) as AgentNotification[];
  } catch {
    return MOCK_AGENT_NOTIFICATIONS;
  }
}

// Sauvegarder les notifications
function saveNotifications(notifications: AgentNotification[]) {
  if (typeof window !== "undefined") {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(notifications));
  }
}

// Marquer une notification comme lue
export async function markAgentNotificationAsRead(
  id: number
): Promise<AgentNotification[]> {
  if (USE_MOCK) {
    const notifications = getStoredNotifications().map((notification) =>
      notification.id === id
        ? { ...notification, read: true }
        : notification
    );

    saveNotifications(notifications);
    return notifications;
  }

  return request<AgentNotification[]>(`/agent/notifications/${id}/read`, {
    method: "PATCH",
  });
}

// Marquer toutes les notifications comme lues
export async function markAllAgentNotificationsAsRead(): Promise<
  AgentNotification[]
> {
  if (USE_MOCK) {
    const notifications = getStoredNotifications().map((notification) => ({
      ...notification,
      read: true,
    }));

    saveNotifications(notifications);
    return notifications;
  }

  return request<AgentNotification[]>("/agent/notifications/read-all", {
    method: "PATCH",
  });
}

// Supprimer une notification
export async function deleteAgentNotification(
  id: number
): Promise<AgentNotification[]> {
  if (USE_MOCK) {
    const notifications = getStoredNotifications().filter(
      (notification) => notification.id !== id
    );

    saveNotifications(notifications);
    return notifications;
  }

  return request<AgentNotification[]>(`/agent/notifications/${id}`, {
    method: "DELETE",
  });
}