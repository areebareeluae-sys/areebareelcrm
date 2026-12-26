"use client";

import React, { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Bell, Clock, UserPlus, ArrowUpRight } from "lucide-react";
import {
  getUserNotifications,
  markNotificationAsRead,
} from "@/lib/notifications-service";

type NotificationItem = {
  id: string;
  userId: string;
  customerId: string;
  type: string;
  title: string;
  message: string;
  isRead: number;
  createdAt: string;
};

export default function NotificationBell({ userId }: { userId?: string }) {
  const router = useRouter();
  const containerRef = useRef<HTMLDivElement>(null);

  const [isOpen, setIsOpen] = useState(false);
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(false);

  const loadNotifications = async (isActive?: () => boolean) => {
    if (isActive && !isActive()) return;
    setLoading(true);
    try {
      const data = await getUserNotifications(userId || undefined);
      if (isActive && !isActive()) return;
      setItems(data || []);
    } catch {
      // Ignore aborted/cancelled requests during route navigation
    } finally {
      if (!isActive || isActive()) {
        setLoading(false);
      }
    }
  };

  useEffect(() => {
    let active = true;
    const isActive = () => active;

    loadNotifications(isActive);

    const interval = setInterval(() => {
      loadNotifications(isActive);
    }, 30000);

    return () => {
      active = false;
      clearInterval(interval);
    };
  }, [userId]);

  useEffect(() => {
    if (!isOpen) return;

    const handleOutsideClick = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    };

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsOpen(false);
      }
    };

    document.addEventListener("mousedown", handleOutsideClick);
    document.addEventListener("keydown", handleEscape);

    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [isOpen]);

  const unreadItems = items.filter((n) => n.isRead === 0);
  const previewUnread = unreadItems.slice(0, 5);
  const unreadCount = unreadItems.length;

  const handleToggle = async () => {
    const nextState = !isOpen;
    setIsOpen(nextState);
    if (nextState) {
      await loadNotifications();
    }
  };

  const handleItemClick = async (item: NotificationItem) => {
    if (item.isRead === 0) {
      try {
        await markNotificationAsRead(item.id, userId || undefined);
      } catch {
        // Ignore navigation abort
      }
      setItems((prev) =>
        prev.map((n) => (n.id === item.id ? { ...n, isRead: 1 } : n))
      );
    }
    setIsOpen(false);
    router.push(`/leads/followup?customerId=${encodeURIComponent(item.customerId)}`);
  };

  const handleViewAll = () => {
    setIsOpen(false);
    router.push("/notifications");
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={handleToggle}
        aria-label={`Notifications (${unreadCount} unread)`}
        className="relative flex h-9 items-center justify-center gap-1.5 rounded-lg border border-gray-200 bg-white px-2.5 text-gray-700 transition hover:bg-gray-50 hover:text-gray-900"
      >
        <Bell className="h-4 w-4 shrink-0" />
        {unreadCount > 0 && (
          <span className="inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-red-600 px-1.5 text-[11px] font-bold leading-none text-white">
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        )}
      </button>

      {isOpen && (
        <div className="fixed inset-x-3 top-16 z-50 rounded-2xl border border-gray-200 bg-white shadow-xl sm:absolute sm:inset-x-auto sm:right-0 sm:top-11 sm:w-96">
          {/* Header */}
          <div className="flex items-center justify-between border-b border-gray-100 px-4 py-3">
            <span className="text-xs font-bold tracking-wide text-gray-800 uppercase">
              Unread Notifications ({unreadCount})
            </span>
            <span className="text-[11px] font-medium text-gray-400">
              Latest 5
            </span>
          </div>

          {/* Unread Preview List (Max 5) */}
          <div className="max-h-80 divide-y divide-gray-100 overflow-y-auto">
            {loading && previewUnread.length === 0 ? (
              <div className="px-4 py-8 text-center text-xs text-gray-400">
                Loading notifications...
              </div>
            ) : previewUnread.length === 0 ? (
              <div className="px-4 py-8 text-center text-xs text-gray-400">
                no unread notifications
              </div>
            ) : (
              previewUnread.map((item) => {
                const isNewLead = item.type === "NEW_LEAD";
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleItemClick(item)}
                    className="flex w-full items-start gap-3 bg-blue-50/40 px-4 py-3 text-left transition hover:bg-gray-50"
                  >
                    <div
                      className={`mt-0.5 shrink-0 rounded-lg p-2 ${
                        isNewLead
                          ? "bg-indigo-100 text-indigo-700"
                          : "bg-amber-100 text-amber-800"
                      }`}
                    >
                      {isNewLead ? (
                        <UserPlus className="h-3.5 w-3.5" />
                      ) : (
                        <Clock className="h-3.5 w-3.5" />
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-bold text-gray-900">
                        {item.title}
                      </p>
                      <p className="mt-0.5 line-clamp-2 text-[11px] text-gray-600">
                        {item.message}
                      </p>
                      <p className="mt-1 text-[10px] text-gray-400">
                        {new Date(item.createdAt).toLocaleString("en-US", {
                          day: "2-digit",
                          month: "short",
                          hour: "2-digit",
                          minute: "2-digit",
                          hour12: true,
                        })}
                      </p>
                    </div>
                  </button>
                );
              })
            )}
          </div>

          {/* Footer: View All */}
          <div className="border-t border-gray-100 bg-gray-50/80 px-4 py-2.5">
            <button
              type="button"
              onClick={handleViewAll}
              className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-blue-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-blue-700"
            >
              View All <ArrowUpRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}