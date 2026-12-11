'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Bell, CheckCheck, Clock, UserPlus, ArrowUpRight } from 'lucide-react';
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

export default function NotificationsPage() {
  const router = useRouter();
  const [userId, setUserId] = useState<string>('');
  const [items, setItems] = useState<NotificationRow[]>([]);
  const [filter, setFilter] = useState<'ALL' | 'UNREAD' | 'NEW_LEAD' | 'OVERDUE_FOLLOWUP'>('ALL');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const match = document.cookie
      .split('; ')
      .find((row) => row.startsWith('userId='));
    const id = match ? decodeURIComponent(match.split('=')[1]) : '';
    setUserId(id);

    if (!id) {
      setLoading(false);
      return;
    }

    (async () => {
      setLoading(true);
      try {
        const data = await getUserNotifications(id);
        setItems(data);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      if (filter === 'UNREAD') return item.isRead === 0;
      if (filter === 'NEW_LEAD') return item.type === 'NEW_LEAD';
      if (filter === 'OVERDUE_FOLLOWUP') return item.type === 'OVERDUE_FOLLOWUP';
      return true;
    });
  }, [items, filter]);

  const unreadCount = items.filter((n) => n.isRead === 0).length;

  const handleOpenLead = async (item: NotificationRow) => {
    if (item.isRead === 0 && userId) {
      await markNotificationAsRead(item.id, userId);
      setItems((prev) =>
        prev.map((n) => (n.id === item.id ? { ...n, isRead: 1 } : n))
      );
    }
    router.push(`/followup?customerId=${encodeURIComponent(item.customerId)}`);
  };

  const handleMarkAllRead = async () => {
    if (!userId) return;
    await markAllNotificationsAsRead(userId);
    setItems((prev) => prev.map((n) => ({ ...n, isRead: 1 })));
  };

  return (
    <div className="p-6 max-w-5xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
            <Bell className="w-6 h-6 text-blue-600" />
            Notifications
          </h1>
          <p className="text-xs text-gray-500 mt-1">
            Nayi assigned leads aur overdue follow-ups ki user-specific alerts.
          </p>
        </div>

        {unreadCount > 0 && (
          <button
            type="button"
            onClick={handleMarkAllRead}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow transition"
          >
            <CheckCheck className="w-4 h-4" /> Mark All Read ({unreadCount})
          </button>
        )}
      </div>

      {/* Filter Tabs */}
      <div className="flex flex-wrap gap-2">
        {[
          { key: 'ALL', label: `All (${items.length})` },
          { key: 'UNREAD', label: `Unread (${unreadCount})` },
          { key: 'NEW_LEAD', label: 'New Leads' },
          { key: 'OVERDUE_FOLLOWUP', label: 'Overdue Follow-ups' },
        ].map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setFilter(tab.key as any)}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold border transition ${
              filter === tab.key
                ? 'bg-blue-600 text-white border-blue-600'
                : 'bg-white text-gray-700 border-gray-200 hover:bg-gray-50'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Notifications List */}
      <div className="bg-white rounded-2xl border border-gray-200 shadow-sm divide-y divide-gray-100 overflow-hidden">
        {loading ? (
          <div className="p-10 text-center text-sm text-gray-400">
            Loading notifications...
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="p-10 text-center text-sm text-gray-400">
            Is filter ke mutabiq koi notification nahi hai.
          </div>
        ) : (
          filteredItems.map((item) => (
            <div
              key={item.id}
              onClick={() => handleOpenLead(item)}
              className={`p-4 cursor-pointer hover:bg-gray-50 transition flex items-start justify-between gap-4 ${
                item.isRead === 0 ? 'bg-blue-50/40' : 'bg-white'
              }`}
            >
              <div className="flex items-start gap-3.5 min-w-0">
                <div
                  className={`p-2.5 rounded-xl shrink-0 mt-0.5 ${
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

                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <h2 className="text-sm font-bold text-gray-900 truncate">
                      {item.title}
                    </h2>
                    {item.isRead === 0 && (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-600 text-white">
                        Unread
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-gray-600 mt-1">{item.message}</p>
                  <p className="text-[11px] text-gray-400 mt-1.5">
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
              </div>

              <span className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 shrink-0">
                Follow up <ArrowUpRight className="w-3.5 h-3.5" />
              </span>
            </div>
          ))
        )}
      </div>
    </div>
  );
}