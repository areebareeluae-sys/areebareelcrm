'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Bell,
  CheckCheck,
  Clock,
  UserPlus,
  ArrowUpRight,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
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

type TabKey = 'ALL' | 'UNREAD' | 'NEW_LEAD' | 'OVERDUE_FOLLOWUP' | 'READ';

const PAGE_SIZE = 20;

export default function NotificationsPage() {
  const router = useRouter();
  const [userId, setUserId] = useState<string>('');
  const [items, setItems] = useState<NotificationRow[]>([]);
  const [activeTab, setActiveTab] = useState<TabKey>('ALL');
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const match = document.cookie
      .split('; ')
      .find((row) => row.startsWith('userId='));
    const id = match ? decodeURIComponent(match.split('=')[1]) : '';
    setUserId(id);

    (async () => {
      setLoading(true);
      try {
        const data = await getUserNotifications(id || undefined);
        setItems(data);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const unreadCount = useMemo(
    () => items.filter((n) => n.isRead === 0).length,
    [items]
  );
  const readCount = useMemo(
    () => items.filter((n) => n.isRead === 1).length,
    [items]
  );
  const newLeadCount = useMemo(
    () => items.filter((n) => n.type === 'NEW_LEAD').length,
    [items]
  );
  const timeupCount = useMemo(
    () => items.filter((n) => n.type === 'OVERDUE_FOLLOWUP').length,
    [items]
  );

  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      if (activeTab === 'UNREAD') return item.isRead === 0;
      if (activeTab === 'READ') return item.isRead === 1;
      if (activeTab === 'NEW_LEAD') return item.type === 'NEW_LEAD';
      if (activeTab === 'OVERDUE_FOLLOWUP') return item.type === 'OVERDUE_FOLLOWUP';
      return true;
    });
  }, [items, activeTab]);

  const totalPages = Math.max(1, Math.ceil(filteredItems.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);

  const paginatedItems = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredItems.slice(start, start + PAGE_SIZE);
  }, [filteredItems, safePage]);

  const handleTabChange = (tab: TabKey) => {
    setActiveTab(tab);
    setCurrentPage(1);
  };

  const handleOpenNotification = async (item: NotificationRow) => {
    if (item.isRead === 0) {
      await markNotificationAsRead(item.id, userId || undefined);
      setItems((prev) =>
        prev.map((n) => (n.id === item.id ? { ...n, isRead: 1 } : n))
      );
    }
    router.push(`/leads/followup?customerId=${encodeURIComponent(item.customerId)}`);
  };

  const handleMarkAllRead = async () => {
    await markAllNotificationsAsRead(userId || undefined);
    setItems((prev) => prev.map((n) => ({ ...n, isRead: 1 })));
  };

  const tabs: Array<{ key: TabKey; label: string }> = [
    { key: 'ALL', label: `All (${items.length})` },
    { key: 'UNREAD', label: `Unread (${unreadCount})` },
    { key: 'NEW_LEAD', label: `New Leads (${newLeadCount})` },
    { key: 'OVERDUE_FOLLOWUP', label: `Timeup Lead (${timeupCount})` },
    { key: 'READ', label: `Read Notification (${readCount})` },
  ];

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
            <Bell className="w-6 h-6 text-blue-600" />
            Notifications
          </h1>
          <p className="text-xs text-gray-500 mt-1">
            Aaj ki nayi leads click karte hi read hoti hain; purani date wali Timeup Leads follow-up hone par read hoti hain.
          </p>
        </div>

        <button
          type="button"
          onClick={handleMarkAllRead}
          disabled={unreadCount === 0}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:bg-gray-300 disabled:cursor-not-allowed text-white text-xs font-semibold shadow transition"
        >
          <CheckCheck className="w-4 h-4" /> Mark All Read ({unreadCount})
        </button>
      </div>

      {/* Tabs (Read Notification end mein) */}
      <div className="flex flex-wrap gap-2">
        {tabs.map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => handleTabChange(tab.key)}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold border transition ${
              activeTab === tab.key
                ? 'bg-blue-600 text-white border-blue-600'
                : 'bg-white text-gray-700 border-gray-200 hover:bg-gray-50'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Table / List View */}
      <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b bg-gray-50 text-[11px] font-bold uppercase text-gray-500">
                <th className="py-3 px-4">Type</th>
                <th className="py-3 px-4">Notification</th>
                <th className="py-3 px-4">Date & Time</th>
                <th className="py-3 px-4">Read Notification</th>
                <th className="py-3 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 text-sm">
              {loading ? (
                <tr>
                  <td colSpan={5} className="p-10 text-center text-gray-400">
                    Loading notifications...
                  </td>
                </tr>
              ) : paginatedItems.length === 0 ? (
                <tr>
                  <td colSpan={5} className="p-10 text-center text-gray-400">
                    Is tab mein koi notification nahi hai.
                  </td>
                </tr>
              ) : (
                paginatedItems.map((item) => {
                  const isNewLead = item.type === 'NEW_LEAD';
                  const isRead = item.isRead === 1;

                  return (
                    <tr
                      key={item.id}
                      onClick={() => handleOpenNotification(item)}
                      className={`cursor-pointer hover:bg-gray-50 transition ${
                        !isRead ? 'bg-blue-50/40' : 'bg-white'
                      }`}
                    >
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold ${
                            isNewLead
                              ? 'bg-indigo-100 text-indigo-700'
                              : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {isNewLead ? (
                            <UserPlus className="w-3.5 h-3.5" />
                          ) : (
                            <Clock className="w-3.5 h-3.5" />
                          )}
                          {isNewLead ? 'New Lead' : 'Timeup Lead'}
                        </span>
                      </td>

                      <td className="py-3.5 px-4">
                        <p className="font-bold text-gray-900 text-xs sm:text-sm">
                          {item.title}
                        </p>
                        <p className="text-xs text-gray-600 mt-0.5">
                          {item.message}
                        </p>
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap text-xs text-gray-500">
                        {new Date(item.createdAt).toLocaleString('en-US', {
                          day: '2-digit',
                          month: 'short',
                          year: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                          hour12: true,
                        })}
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap text-xs">
                        {isRead ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-700 font-semibold">
                            <CheckCircle2 className="w-3.5 h-3.5" /> Read
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-blue-100 text-blue-700 font-semibold">
                            Unread
                          </span>
                        )}
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap text-right">
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600">
                          Follow up <ArrowUpRight className="w-3.5 h-3.5" />
                        </span>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* 20-Item Pagination Controls */}
        {filteredItems.length > 0 && (
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 px-4 py-3 border-t bg-gray-50 text-xs text-gray-600">
            <div>
              Showing {(safePage - 1) * PAGE_SIZE + 1}–
              {Math.min(safePage * PAGE_SIZE, filteredItems.length)} of{' '}
              {filteredItems.length} (20 per page)
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border bg-white hover:bg-gray-100 disabled:opacity-40 disabled:cursor-not-allowed font-medium"
              >
                <ChevronLeft className="w-3.5 h-3.5" /> Prev
              </button>

              {Array.from({ length: totalPages }, (_, idx) => idx + 1).map(
                (pageNum) => (
                  <button
                    key={pageNum}
                    type="button"
                    onClick={() => setCurrentPage(pageNum)}
                    className={`min-w-[30px] py-1.5 px-2 rounded-lg border font-semibold transition ${
                      safePage === pageNum
                        ? 'bg-blue-600 text-white border-blue-600'
                        : 'bg-white text-gray-700 border-gray-200 hover:bg-gray-100'
                    }`}
                  >
                    {pageNum}
                  </button>
                )
              )}

              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border bg-white hover:bg-gray-100 disabled:opacity-40 disabled:cursor-not-allowed font-medium"
              >
                Next <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}