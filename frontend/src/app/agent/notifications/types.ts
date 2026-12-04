export type NotificationType = "Visite" | "Client" | "Bien" | "Système";

export type NotificationFilter = "Toutes" | "Non lues" | "Lues";

export interface AgentNotification {
  id: number;
  title: string;
  message: string;
  date: string;
  time: string;
  type: NotificationType;
  read: boolean;
}

export interface AgentNotificationsData {
  notifications: AgentNotification[];
  total: number;
  unread: number;
}