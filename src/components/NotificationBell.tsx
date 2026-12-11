'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Bell, CheckCheck, Clock, UserPlus } from 'lucide-react';
import {
  getUserNotifications,
  markAllNotificationsAsRead,
  markNotificationAsRead,
} from '@/lib/notifications-service';

type NotificationRow = {
  id: string;
  userId: string;
  customerId: string;
  type: string;
  title: string;
  message: string;
  isRead: number;
  createdAt: string;
};

export default function NotificationBell({ userId }: { userId: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<NotificationRow[]>([]);
  const [loading, setLoading] = useState(false);

  const loadNotifications = async () => {
    if (!userId) return;
    setLoading(true);
    try {
      const data = await getUserNotifications(userId);
      setItems(data);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadNotifications();
    const interval = setInterval(loadNotifications, 60 * 1000); // Har 1 minute baad refresh
    return () => clearInterval(interval);
  }, [userId]);

  const unreadCount = items.filter((n) => n.isRead === 0).length;

  const handleNotificationClick = async (item: NotificationRow) => {
    if (item.isRead === 0) {
      await markNotificationAsRead(item.id, userId);
      setItems((prev) =>
        prev.map((n) => (n.id === item.id ? { ...n, isRead: 1 } : n))
      );
    }
    setOpen(false);
    router.push(`/followup?customerId=${encodeURIComponent(item.customerId)}`);
  };

  const handleMarkAllRead = async () => {
    await markAllNotificationsAsRead(userId);
    setItems((prev) => prev.map((n) => ({ ...n, isRead: 1 })));
  };

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => {
          const next = !open;
          setOpen(next);
          if (next) loadNotifications();
        }}
        className="relative p-2 rounded-xl border border-gray-200 bg-white hover:bg-gray-50 text-gray-700 transition"
        aria-label="Notifications"
      >
        <Bell className="w-4 h-4" />
        {unreadCount > 0 && (
          <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-red-600 text-white text-[10px] font-bold flex items-center justify-center">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="fixed sm:absolute right-4 sm:right-0 mt-2 w-80 sm:w-96 bg-white border border-gray-200 rounded-2xl shadow-xl z-[9999] overflow-hidden">
          <div className="flex items-center justify-between px-4 py-3 border-b bg-gray-50">
            <span className="text-xs font-bold text-gray-800 uppercase tracking-wider">
              Notifications ({unreadCount} unread)
            </span>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={handleMarkAllRead}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-600 hover:underline"
              >
                <CheckCheck className="w-3.5 h-3.5" /> Mark all read
              </button>
            )}
          </div>

          <div className="max-h-96 overflow-y-auto divide-y divide-gray-100">
            {loading && items.length === 0 ? (
              <div className="p-6 text-center text-xs text-gray-400">Loading...</div>
            ) : items.length === 0 ? (
              <div className="p-6 text-center text-xs text-gray-400">
                Koi notification nahi hai.
              </div>
            ) : (
              items.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNotificationClick(item)}
                  className={`w-full text-left p-3.5 hover:bg-gray-50 transition flex items-start gap-3 ${
                    item.isRead === 0 ? 'bg-blue-50/40' : 'bg-white'
                  }`}
                >
                  <div
                    className={`p-2 rounded-lg shrink-0 mt-0.5 ${
                      item.type === 'NEW_LEAD'
                        ? 'bg-indigo-100 text-indigo-600'
                        : 'bg-amber-100 text-amber-700'
                    }`}
                  >
                    {item.type === 'NEW_LEAD' ? (
                      <UserPlus className="w-4 h-4" />
                    ) : (
                      <Clock className="w-4 h-4" />
                    )}
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-bold text-gray-900 truncate">{item.title}</p>
                      {item.isRead === 0 && (
                        <span className="w-2 h-2 rounded-full bg-blue-600 shrink-0" />
                      )}
                    </div>
                    <p className="text-xs text-gray-600 mt-0.5 leading-snug">{item.message}</p>
                    <p className="text-[10px] text-gray-400 mt-1">
                      {new Date(item.createdAt).toLocaleString('en-US', {
                        day: '2-digit',
                        month: 'short',
                        year: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                        hour12: true,
                      })}
                    </p>
                  </div>
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}