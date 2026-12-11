'use client';

import React, { useEffect, useState } from 'react';
import {
  Users,
  UserCheck,
  UserX,
  PhoneOff,
  UserMinus,
  Filter,
  BarChart3,
} from 'lucide-react';
import {
  getLeadDashboardData,
  type LeadDashboardData,
} from '@/lib/lead-dashboard-service';

type LeadStatusOption = 'Contacted' | 'Qualified' | 'Visit Booked' | 'Won' | 'Lost';

const LEAD_STATUS_OPTIONS: readonly LeadStatusOption[] = [
  'Contacted',
  'Qualified',
  'Visit Booked',
  'Won',
  'Lost',
];

const INITIAL_DATA: LeadDashboardData = {
  isAdmin: false,
  currentUserId: '',
  currentUserName: '',
  salesUsers: [],
  selectedUserId: 'ALL',
  totalLeads: 0,
  assignedLeads: 0,
  unassignedLeads: 0,
  noFollowupLeads: 0,
  assignedNoFollowupLeads: 0,
  statusCounts: {
    Contacted: 0,
    Qualified: 0,
    'Visit Booked': 0,
    Won: 0,
    Lost: 0,
  },
};

const STATUS_BADGE_STYLES: Record<string, string> = {
  Contacted: 'bg-sky-50 text-sky-700 border-sky-200',
  Qualified: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  'Visit Booked': 'bg-amber-50 text-amber-800 border-amber-200',
  Won: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Lost: 'bg-rose-50 text-rose-700 border-rose-200',
};

export default function LeadDashboardPage() {
  const [selectedUserId, setSelectedUserId] = useState<string>('ALL');
  const [data, setData] = useState<LeadDashboardData>(INITIAL_DATA);
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    let active = true;

    const match = document.cookie
      .split('; ')
      .find((row) => row.startsWith('userId='));
    const cookieUserId = match ? decodeURIComponent(match.split('=')[1]) : '';

    (async () => {
      setLoading(true);
      try {
        const result = await getLeadDashboardData(
          selectedUserId,
          cookieUserId || undefined
        );
        if (active) {
          setData(result);
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    })();

    return () => {
      active = false;
    };
  }, [selectedUserId]);

  const summaryCards = [
    {
      label: 'Total Leads',
      value: data.totalLeads,
      icon: Users,
      iconWrap: 'bg-blue-100 text-blue-700',
    },
    {
      label: 'Assigned Leads',
      value: data.assignedLeads,
      icon: UserCheck,
      iconWrap: 'bg-emerald-100 text-emerald-700',
    },
    {
      label: 'Assigned (No Follow-up)',
      value: data.assignedNoFollowupLeads,
      icon: UserMinus,
      iconWrap: 'bg-orange-100 text-orange-700',
    },
    {
      label: 'Unassigned Leads',
      value: data.unassignedLeads,
      icon: UserX,
      iconWrap: 'bg-amber-100 text-amber-700',
    },
    {
      label: 'No Follow-up Leads',
      value: data.noFollowupLeads,
      icon: PhoneOff,
      iconWrap: 'bg-rose-100 text-rose-700',
    },
  ];

  const scopeLabel = data.isAdmin
    ? selectedUserId === 'ALL'
      ? 'All Sales Users'
      : data.salesUsers.find((u) => u.id === selectedUserId)?.name ||
        'Selected User'
    : data.currentUserName || 'My Leads';

  return (
    <div className="mx-auto max-w-6xl space-y-6 p-6">
      {/* Top Header + Admin User Filter */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold text-gray-900">
            <BarChart3 className="h-6 w-6 text-blue-600" />
            Lead Dashboard
          </h1>
          <p className="mt-1 text-xs text-gray-500">
            {data.isAdmin
              ? 'Sab users aur sales team ki lead report, follow-up coverage aur status breakdown.'
              : 'Aapki apni leads ki report, follow-up status aur lead stages.'}
          </p>
        </div>

        {data.isAdmin ? (
          <div className="flex items-center gap-2">
            <Filter className="h-4 w-4 text-gray-500" />
            <select
              aria-label="Filter by sales user"
              value={selectedUserId}
              onChange={(e) => setSelectedUserId(e.target.value)}
              className="rounded-lg border border-gray-300 bg-white px-3.5 py-2 text-xs font-semibold text-gray-800 shadow-xs transition focus:border-blue-500 focus:outline-none"
            >
              <option value="ALL">All Sales Users</option>
              {data.salesUsers.map((user) => (
                <option key={user.id} value={user.id}>
                  {user.name}
                </option>
              ))}
            </select>
          </div>
        ) : (
          <span className="inline-flex items-center rounded-lg border border-gray-200 bg-gray-50 px-3 py-1.5 text-xs font-semibold text-gray-700">
            My Report ({scopeLabel})
          </span>
        )}
      </div>

      {/* Main Metrics Grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {summaryCards.map((card) => {
          const IconComponent = card.icon;
          return (
            <div
              key={card.label}
              className="rounded-2xl border border-gray-200 bg-white p-5 shadow-xs"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-gray-500">
                  {card.label}
                </span>
                <span className={`rounded-xl p-2.5 ${card.iconWrap}`}>
                  <IconComponent className="h-4 w-4" />
                </span>
              </div>
              <p className="mt-3 text-2xl font-bold text-gray-900">
                {loading ? '—' : card.value}
              </p>
            </div>
          );
        })}
      </div>

      {/* Lead Status Breakdown Section */}
      <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-xs">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-sm font-bold text-gray-900">
            Leads By Status
          </h2>
          <span className="text-xs text-gray-400">{scopeLabel}</span>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5">
          {LEAD_STATUS_OPTIONS.map((status) => (
            <div
              key={status}
              className={`rounded-xl border p-4 ${
                STATUS_BADGE_STYLES[status] ||
                'border-gray-200 bg-gray-50 text-gray-800'
              }`}
            >
              <p className="text-xs font-semibold">{status}</p>
              <p className="mt-2 text-2xl font-bold">
                {loading ? '—' : data.statusCounts[status]}
              </p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}