"use client";

import { useEffect, useMemo, useState } from "react";

import {
  Bell,
  BellRing,
  CalendarDays,
  UserRound,
  Home,
  CheckCheck,
  Trash2,
  Clock,
  Info,
  CheckCircle2,
  Loader2,
  Inbox,
  X,
  ArrowRight,
} from "lucide-react";

import {
  getAgentNotifications,
  markAgentNotificationAsRead,
  markAllAgentNotificationsAsRead,
  deleteAgentNotification,
} from "@/lib/api/agent-notifications";

import type {
  AgentNotification,
  NotificationFilter,
  NotificationType,
} from "./types";

/* =========================
   NOTIFICATION ICON
========================= */

function getNotificationIcon(type: NotificationType) {
  switch (type) {
    case "Visite":
      return <CalendarDays size={21} />;

    case "Client":
      return <UserRound size={21} />;

    case "Bien":
      return <Home size={21} />;

    default:
      return <Info size={21} />;
  }
}

/* =========================
   NOTIFICATION COLORS
========================= */

function getNotificationColor(type: NotificationType) {
  switch (type) {
    case "Visite":
      return "bg-blue-50 text-blue-700";

    case "Client":
      return "bg-purple-50 text-purple-700";

    case "Bien":
      return "bg-green-50 text-green-700";

    default:
      return "bg-amber-50 text-amber-700";
  }
}

/* =========================
   STAT CARD
========================= */

function StatCard({
  title,
  value,
  icon,
  color,
  description,
}: {
  title: string;
  value: number;
  icon: React.ReactNode;
  color: string;
  description: string;
}) {
  return (
    <div className="group min-w-0 rounded-2xl border border-[#E9E8DF] bg-white p-5 shadow-sm transition-all duration-300 hover:-translate-y-1 hover:shadow-md sm:p-6">

      <div className="flex items-start justify-between gap-3">

        <div className="min-w-0">
          <p className="text-sm font-medium text-[#687995]">
            {title}
          </p>

          <p className={`mt-3 text-3xl font-bold ${color}`}>
            {value}
          </p>

          <p className="mt-2 text-xs text-[#9AA3B2]">
            {description}
          </p>
        </div>

        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#F7F7ED] text-[#CBA45C] transition group-hover:bg-[#FFF4D9]">
          {icon}
        </div>

      </div>
    </div>
  );
}

/* =========================
   MAIN PAGE
========================= */

export default function AgentNotificationsPage() {
  const [notifications, setNotifications] = useState<AgentNotification[]>([]);

  const [filter, setFilter] =
    useState<NotificationFilter>("Toutes");

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [actionLoading, setActionLoading] = useState(false);

  /* LOAD NOTIFICATIONS */

  useEffect(() => {
    async function loadNotifications() {
      try {
        setLoading(true);
        setError("");

        const data = await getAgentNotifications();

        setNotifications(data.notifications);
      } catch {
        setError("Impossible de charger les notifications.");
      } finally {
        setLoading(false);
      }
    }

    loadNotifications();
  }, []);

  /* STATISTICS */

  const unreadCount = notifications.filter(
    (notification) => !notification.read
  ).length;

  const readCount = notifications.length - unreadCount;

  /* FILTER */

  const filteredNotifications = useMemo(() => {
    return notifications.filter((notification) => {
      if (filter === "Non lues") {
        return !notification.read;
      }

      if (filter === "Lues") {
        return notification.read;
      }

      return true;
    });
  }, [notifications, filter]);

  /* MARK ONE AS READ */

  async function handleMarkAsRead(id: number) {
    try {
      setError("");

      const updated = await markAgentNotificationAsRead(id);

      setNotifications(updated);
    } catch {
      setError("Impossible de modifier cette notification.");
    }
  }

  /* MARK ALL AS READ */

  async function handleMarkAllAsRead() {
    if (unreadCount === 0) return;

    try {
      setActionLoading(true);
      setError("");

      const updated = await markAllAgentNotificationsAsRead();

      setNotifications(updated);
    } catch {
      setError("Impossible de modifier les notifications.");
    } finally {
      setActionLoading(false);
    }
  }

  /* DELETE */

  async function handleDelete(id: number) {
    try {
      setError("");

      const updated = await deleteAgentNotification(id);

      setNotifications(updated);
    } catch {
      setError("Impossible de supprimer cette notification.");
    }
  }

  return (
    <main className="min-h-screen w-full min-w-0 max-w-full overflow-x-hidden bg-[#F7F7ED] px-4 py-6 sm:px-6 lg:px-8">

      <div className="mx-auto w-full min-w-0 max-w-[1500px]">

        {/* =========================
            HEADER
        ========================= */}

        <div className="mb-8 flex min-w-0 flex-col gap-5 xl:flex-row xl:items-center xl:justify-between">

          <div className="min-w-0">

            <div className="flex items-center gap-3">

              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#FFF2D7] text-[#CBA45C]">
                <BellRing size={25} />
              </div>

              <h1 className="text-2xl font-bold tracking-tight text-[#142D56] sm:text-3xl">
                Notifications
              </h1>

            </div>

            <p className="mt-3 max-w-xl text-sm leading-6 text-[#687995] sm:text-base">
              Consultez les dernières activités et mises à jour de votre espace.
            </p>

          </div>

          <button
            onClick={handleMarkAllAsRead}
            disabled={unreadCount === 0 || loading || actionLoading}
            className="flex w-full shrink-0 items-center justify-center gap-2 rounded-xl border border-[#CBA45C] bg-white px-5 py-3.5 text-sm font-semibold text-[#142D56] shadow-sm transition-all hover:bg-[#FFF8E8] disabled:cursor-not-allowed disabled:opacity-50 sm:w-fit"
          >
            {actionLoading ? (
              <Loader2 size={19} className="animate-spin" />
            ) : (
              <CheckCheck size={19} />
            )}

            Tout marquer comme lu
          </button>

        </div>

        {/* =========================
            ERROR MESSAGE
        ========================= */}

        {error && (
          <div className="mb-6 flex items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-600">

            <span>{error}</span>

            <button
              onClick={() => setError("")}
              className="shrink-0 rounded-lg p-1 hover:bg-red-100"
            >
              <X size={17} />
            </button>

          </div>
        )}

        {/* =========================
            STATISTICS
        ========================= */}

        <section className="mb-8 grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">

          <StatCard
            title="Total notifications"
            value={notifications.length}
            icon={<Bell size={23} />}
            color="text-[#142D56]"
            description="Toutes vos notifications"
          />

          <StatCard
            title="Non lues"
            value={unreadCount}
            icon={<BellRing size={23} />}
            color="text-[#CBA45C]"
            description="Notifications en attente"
          />

          <StatCard
            title="Lues"
            value={readCount}
            icon={<CheckCircle2 size={23} />}
            color="text-green-600"
            description="Notifications consultées"
          />

        </section>

        {/* =========================
            NOTIFICATION SECTION
        ========================= */}

        <section className="min-w-0">

          {/* SECTION HEADER */}

          <div className="mb-5 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">

            <div>
              <h2 className="text-lg font-bold text-[#142D56]">
                Centre de notifications
              </h2>

              <p className="mt-1 text-xs text-[#8994A8]">
                Retrouvez toutes vos activités récentes.
              </p>
            </div>

            <span className="w-fit rounded-full bg-[#FFF2D7] px-3 py-1.5 text-xs font-semibold text-[#A47A32]">
              {filteredNotifications.length} notification(s)
            </span>

          </div>

          {/* FILTERS */}

          <div className="mb-5 flex flex-wrap gap-2">

            {(["Toutes", "Non lues", "Lues"] as const).map((item) => {

              const active = filter === item;

              const count =
                item === "Non lues"
                  ? unreadCount
                  : item === "Lues"
                    ? readCount
                    : notifications.length;

              return (
                <button
                  key={item}
                  onClick={() => setFilter(item)}
                  className={`flex items-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold transition-all duration-200 ${
                    active
                      ? "bg-[#142D56] text-white shadow-md shadow-[#142D56]/10"
                      : "border border-[#E6E5DC] bg-white text-[#687995] hover:border-[#CBA45C] hover:text-[#142D56]"
                  }`}
                >
                  {item}

                  <span
                    className={`rounded-full px-2 py-0.5 text-xs ${
                      active
                        ? "bg-white/15 text-white"
                        : "bg-[#F1F1EB] text-[#687995]"
                    }`}
                  >
                    {count}
                  </span>

                </button>
              );
            })}

          </div>

          {/* =========================
              NOTIFICATIONS LIST
          ========================= */}

          <div className="min-w-0 overflow-hidden rounded-2xl border border-[#E9E8DF] bg-white shadow-sm">

            {/* LOADING */}

            {loading ? (

              <div className="flex flex-col items-center justify-center px-4 py-20">

                <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#FFF4DE]">
                  <Loader2
                    size={28}
                    className="animate-spin text-[#CBA45C]"
                  />
                </div>

                <p className="mt-4 text-sm font-medium text-[#142D56]">
                  Chargement des notifications...
                </p>

                <p className="mt-1 text-xs text-[#9AA3B2]">
                  Veuillez patienter un instant.
                </p>

              </div>

            ) : filteredNotifications.length > 0 ? (

              <div>

                {filteredNotifications.map((notification, index) => (

                  <NotificationItem
                    key={notification.id}
                    notification={notification}
                    index={index}
                    onMarkAsRead={handleMarkAsRead}
                    onDelete={handleDelete}
                  />

                ))}

              </div>

            ) : (

              /* EMPTY STATE */

              <div className="flex flex-col items-center justify-center px-5 py-20 text-center">

                <div className="flex h-20 w-20 items-center justify-center rounded-full bg-[#F7F7ED]">
                  <Inbox size={36} className="text-[#CBA45C]" />
                </div>

                <h3 className="mt-5 text-lg font-bold text-[#142D56]">
                  Aucune notification
                </h3>

                <p className="mt-2 max-w-sm text-sm leading-6 text-[#8994A8]">
                  Il n&apos;y a aucune notification dans cette catégorie pour le moment.
                </p>

                {filter !== "Toutes" && (
                  <button
                    onClick={() => setFilter("Toutes")}
                    className="mt-5 flex items-center gap-2 rounded-xl bg-[#142D56] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#203D6D]"
                  >
                    Voir toutes les notifications
                    <ArrowRight size={16} />
                  </button>
                )}

              </div>

            )}

          </div>

        </section>

        {/* FOOTER */}

        <div className="mt-6 flex flex-wrap items-center justify-center gap-2 text-xs text-[#9AA3B2]">

          <CheckCircle2 size={14} className="text-[#CBA45C]" />

          <span>
            Vous êtes à jour avec les dernières activités de votre espace.
          </span>

        </div>

      </div>

    </main>
  );
}

/* =========================
   NOTIFICATION ITEM
========================= */

function NotificationItem({
  notification,
  index,
  onMarkAsRead,
  onDelete,
}: {
  notification: AgentNotification;
  index: number;
  onMarkAsRead: (id: number) => void;
  onDelete: (id: number) => void;
}) {
  return (
    <div
      className={`group relative flex min-w-0 flex-col gap-4 border-b border-[#F0F0E9] p-4 transition-all duration-200 last:border-0 sm:p-5 lg:flex-row lg:items-start ${
        !notification.read
          ? "bg-[#FFFCF4] hover:bg-[#FFF9E9]"
          : "bg-white hover:bg-[#FCFCF9]"
      }`}
    >

      {/* UNREAD INDICATOR */}

      {!notification.read && (
        <div className="absolute bottom-4 left-0 top-4 w-1 rounded-r-full bg-[#CBA45C]" />
      )}

      {/* ICON */}

      <div
        className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ${getNotificationColor(
          notification.type
        )}`}
      >
        {getNotificationIcon(notification.type)}
      </div>

      {/* CONTENT */}

      <div className="min-w-0 flex-1">

        <div className="flex flex-wrap items-center gap-2">

          <h3 className="break-words text-sm font-bold text-[#142D56] sm:text-base">
            {notification.title}
          </h3>

          {!notification.read && (
            <span className="rounded-full bg-[#FFF0D0] px-2 py-1 text-[10px] font-bold text-[#A47A32]">
              NOUVEAU
            </span>
          )}

        </div>

        <p className="mt-2 break-words text-sm leading-6 text-[#687995]">
          {notification.message}
        </p>

        {/* META DATA */}

        <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">

          <span className="flex items-center gap-1.5 text-xs text-[#9AA3B2]">
            <Clock size={14} />
            {notification.date} à {notification.time}
          </span>

          <span className="rounded-lg bg-[#F3F4F0] px-2.5 py-1 text-xs font-medium text-[#687995]">
            {notification.type}
          </span>

          <span
            className={`flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium ${
              notification.read
                ? "bg-green-50 text-green-700"
                : "bg-amber-50 text-amber-700"
            }`}
          >
            {notification.read ? (
              <CheckCircle2 size={12} />
            ) : (
              <Bell size={12} />
            )}

            {notification.read ? "Lue" : "Non lue"}
          </span>

        </div>

      </div>

      {/* ACTIONS */}

      <div className="flex shrink-0 items-center gap-2 border-t border-[#F0F0E9] pt-3 lg:border-0 lg:pt-0">

        {!notification.read && (
          <button
            onClick={() => onMarkAsRead(notification.id)}
            title="Marquer comme lu"
            className="flex items-center gap-2 rounded-lg border border-[#E6EAF0] bg-white px-3 py-2 text-xs font-semibold text-[#142D56] transition hover:border-[#CBA45C] hover:bg-[#FFF8E8]"
          >
            <CheckCheck size={16} />
            <span>Marquer comme lu</span>
          </button>
        )}

        <button
          onClick={() => {
            if (
              window.confirm(
                "Voulez-vous vraiment supprimer cette notification ?"
              )
            ) {
              onDelete(notification.id);
            }
          }}
          title="Supprimer"
          className="flex h-9 w-9 items-center justify-center rounded-lg border border-red-100 bg-white text-red-500 transition hover:bg-red-50"
        >
          <Trash2 size={17} />
        </button>

      </div>

    </div>
  );
}