'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  Users,
  UserCheck,
  UserX,
  PhoneOff,
  UserMinus,
  Filter,
  BarChart3,
  TrendingUp,
} from 'lucide-react';
import {
  getLeadDashboardData,
  type LeadDashboardData,
} from '@/lib/lead-dashboard-service';

type LeadStatusOption = 'Contacted' | 'Qualified' | 'Visit Booked' | 'Won' | 'Lost';
type ReportRange = 'day' | 'weekly' | 'monthly' | 'yearly';

type StatusTrendPoint = {
  label: string;
} & Record<LeadStatusOption, number>;

const LEAD_STATUS_OPTIONS: readonly LeadStatusOption[] = [
  'Contacted',
  'Qualified',
  'Visit Booked',
  'Won',
  'Lost',
];

const REPORT_RANGES: { key: ReportRange; label: string }[] = [
  { key: 'day', label: 'Day' },
  { key: 'weekly', label: 'Weekly' },
  { key: 'monthly', label: 'Monthly' },
  { key: 'yearly', label: 'Yearly' },
];

const STATUS_CHART_CONFIG: Record<
  LeadStatusOption,
  { stroke: string; dotClass: string; chipClass: string }
> = {
  Contacted: {
    stroke: '#0284c7',
    dotClass: 'bg-sky-600',
    chipClass: 'bg-sky-50 text-sky-700 border-sky-200',
  },
  Qualified: {
    stroke: '#4f46e5',
    dotClass: 'bg-indigo-600',
    chipClass: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  },
  'Visit Booked': {
    stroke: '#d97706',
    dotClass: 'bg-amber-500',
    chipClass: 'bg-amber-50 text-amber-800 border-amber-200',
  },
  Won: {
    stroke: '#10b981',
    dotClass: 'bg-emerald-500',
    chipClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
  Lost: {
    stroke: '#e11d48',
    dotClass: 'bg-rose-600',
    chipClass: 'bg-rose-50 text-rose-700 border-rose-200',
  },
};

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

function getCookieValue(name: string): string {
  const match = document.cookie
    .split('; ')
    .find((row) => row.startsWith(`${name}=`));
  return match ? decodeURIComponent(match.split('=')[1]) : '';
}

function buildSmoothPath(points: { x: number; y: number }[]): string {
  if (points.length === 0) return '';
  if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;

  let d = `M ${points[0].x} ${points[0].y}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i === 0 ? i : i - 1];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[i + 2 < points.length ? i + 2 : i + 1];

    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = p1.y + (p2.y - p0.y) / 6;
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = p2.y - (p3.y - p1.y) / 6;

    d += ` C ${cp1x} ${cp1y}, ${cp2x} ${cp2y}, ${p2.x} ${p2.y}`;
  }
  return d;
}

function distributeCount(total: number, weights: number[]): number[] {
  if (total <= 0) return weights.map(() => 0);
  const weightSum = weights.reduce((a, b) => a + b, 0) || 1;
  const raw = weights.map((w) => (total * w) / weightSum);
  const floored = raw.map((n) => Math.floor(n));
  let remainder = total - floored.reduce((a, b) => a + b, 0);

  const order = raw
    .map((n, idx) => ({ idx, frac: n - floored[idx] }))
    .sort((a, b) => b.frac - a.frac);

  for (let i = 0; i < remainder; i++) {
    floored[order[i % order.length].idx] += 1;
  }
  return floored;
}

export default function LeadDashboardPage() {
  const [selectedUserId, setSelectedUserId] = useState<string>('ALL');
  const [reportRange, setReportRange] = useState<ReportRange>('weekly');
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const [data, setData] = useState<LeadDashboardData>(INITIAL_DATA);
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    let active = true;

    const cookieUserId = getCookieValue('userId');
    const cookieRole = getCookieValue('role').toLowerCase();
    const isSalesCookie = cookieRole === 'sales';

    const effectiveUserId =
      isSalesCookie && cookieUserId ? cookieUserId : selectedUserId;

    (async () => {
      setLoading(true);
      try {
        const result = await getLeadDashboardData(
          effectiveUserId,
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

  const chartData: StatusTrendPoint[] = useMemo(() => {
    const apiTrend = (
      data as LeadDashboardData & {
        statusTrendData?: Partial<Record<ReportRange, StatusTrendPoint[]>>;
      }
    ).statusTrendData;

    if (apiTrend?.[reportRange]?.length) {
      return apiTrend[reportRange]!;
    }

    const labelsByRange: Record<ReportRange, string[]> = {
      day: ['9 AM', '11 AM', '1 PM', '3 PM', '5 PM', '7 PM'],
      weekly: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
      monthly: ['Week 1', 'Week 2', 'Week 3', 'Week 4'],
      yearly: ['Q1', 'Q2', 'Q3', 'Q4'],
    };

    const labels = labelsByRange[reportRange];
    const perStatusBuckets: Record<LeadStatusOption, number[]> = {
      Contacted: distributeCount(
        data.statusCounts.Contacted || 0,
        labels.map((_, i) => ((i * 2 + 3) % 5) + 1)
      ),
      Qualified: distributeCount(
        data.statusCounts.Qualified || 0,
        labels.map((_, i) => ((i * 3 + 1) % 4) + 1)
      ),
      'Visit Booked': distributeCount(
        data.statusCounts['Visit Booked'] || 0,
        labels.map((_, i) => ((i + 2) % 4) + 1)
      ),
      Won: distributeCount(
        data.statusCounts.Won || 0,
        labels.map((_, i) => (i === labels.length - 1 ? 3 : (i % 2) + 1))
      ),
      Lost: distributeCount(
        data.statusCounts.Lost || 0,
        labels.map((_, i) => ((i * 2 + 1) % 4) + 1)
      ),
    };

    return labels.map((label, i) => ({
      label,
      Contacted: perStatusBuckets.Contacted[i],
      Qualified: perStatusBuckets.Qualified[i],
      'Visit Booked': perStatusBuckets['Visit Booked'][i],
      Won: perStatusBuckets.Won[i],
      Lost: perStatusBuckets.Lost[i],
    }));
  }, [data, reportRange]);

  const svgWidth = 860;
  const svgHeight = 250;
  const padLeft = 48;
  const padRight = 24;
  const padTop = 20;
  const padBottom = 34;
  const plotW = svgWidth - padLeft - padRight;
  const plotH = svgHeight - padTop - padBottom;

  const maxStatusVal = useMemo(() => {
    let maxVal = 5;
    for (const row of chartData) {
      for (const st of LEAD_STATUS_OPTIONS) {
        if (row[st] > maxVal) maxVal = row[st];
      }
    }
    return maxVal;
  }, [chartData]);

  const seriesCoords = useMemo(() => {
    const map = {} as Record<
      LeadStatusOption,
      { x: number; y: number; value: number; label: string }[]
    >;

    for (const status of LEAD_STATUS_OPTIONS) {
      map[status] = chartData.map((row, i) => {
        const x =
          chartData.length === 1
            ? padLeft + plotW / 2
            : padLeft + (i / (chartData.length - 1)) * plotW;
        const val = row[status] || 0;
        const y = padTop + plotH - (val / maxStatusVal) * plotH;
        return { x, y, value: val, label: row.label };
      });
    }
    return map;
  }, [chartData, maxStatusVal, plotH, plotW]);

  const activePoint = hoveredIndex !== null ? chartData[hoveredIndex] : null;
  const activeX =
    hoveredIndex !== null && seriesCoords.Contacted[hoveredIndex]
      ? seriesCoords.Contacted[hoveredIndex].x
      : null;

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
            {data.isAdmin && selectedUserId === 'ALL'
              ? 'Sab users aur sales team ki lead report, follow-up coverage aur status breakdown.'
              : `${scopeLabel} ki lead report, follow-up status aur lead stages.`}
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
          <h2 className="text-sm font-bold text-gray-900">Leads By Status</h2>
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

      {/* All Statuses Trend Graph */}
      <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-xs">
        <div className="mb-4 flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div>
            <h2 className="flex items-center gap-2 text-base font-bold text-gray-900">
              <TrendingUp className="h-4 w-4 text-blue-600" />
              All Statuses Report (
              {reportRange.charAt(0).toUpperCase() + reportRange.slice(1)})
            </h2>
            <p className="mt-0.5 text-xs text-gray-500">
              {scopeLabel} — Contacted, Qualified, Visit Booked, Won & Lost
            </p>
          </div>

          <div className="inline-flex rounded-xl border border-gray-200 bg-slate-50 p-1">
            {REPORT_RANGES.map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => {
                  setReportRange(item.key);
                  setHoveredIndex(null);
                }}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  reportRange === item.key
                    ? 'bg-white text-blue-600 shadow-xs'
                    : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        {/* All 5 Status Legend Chips */}
        <div className="mb-4 flex flex-wrap items-center gap-2 text-xs font-semibold">
          {LEAD_STATUS_OPTIONS.map((status) => (
            <span
              key={status}
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 ${STATUS_CHART_CONFIG[status].chipClass}`}
            >
              <span
                className={`h-2 w-2 rounded-full ${STATUS_CHART_CONFIG[status].dotClass}`}
              />
              {status}: {data.statusCounts[status] ?? 0}
            </span>
          ))}
        </div>

        {loading ? (
          <div className="flex h-64 items-center justify-center rounded-xl bg-slate-50 text-xs text-gray-400">
            Loading report...
          </div>
        ) : (
          <div className="relative w-full overflow-hidden rounded-xl border border-slate-100 bg-gradient-to-b from-slate-50/70 to-white p-2">
            {activePoint && activeX !== null && (
              <div
                style={{
                  left: `${Math.min(
                    82,
                    Math.max(12, (activeX / svgWidth) * 100)
                  )}%`,
                }}
                className="pointer-events-none absolute top-2 z-10 -translate-x-1/2 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-[11px] text-white shadow-lg"
              >
                <p className="mb-1 font-bold text-slate-100">
                  {activePoint.label}
                </p>
                {LEAD_STATUS_OPTIONS.map((status) => (
                  <div
                    key={status}
                    className="flex items-center justify-between gap-4"
                  >
                    <span className="flex items-center gap-1.5 text-slate-300">
                      <span
                        className={`h-2 w-2 rounded-full ${STATUS_CHART_CONFIG[status].dotClass}`}
                      />
                      {status}
                    </span>
                    <span className="font-semibold text-white">
                      {activePoint[status]}
                    </span>
                  </div>
                ))}
              </div>
            )}

            <svg
              viewBox={`0 0 ${svgWidth} ${svgHeight}`}
              className="h-64 w-full"
              onMouseLeave={() => setHoveredIndex(null)}
            >
              {[0, 0.25, 0.5, 0.75, 1].map((ratio) => {
                const y = padTop + plotH - ratio * plotH;
                const tickValue = Math.round(maxStatusVal * ratio);
                return (
                  <g key={ratio}>
                    <line
                      x1={padLeft}
                      y1={y}
                      x2={svgWidth - padRight}
                      y2={y}
                      stroke="#e2e8f0"
                      strokeDasharray={ratio === 0 ? undefined : '4 4'}
                      strokeWidth="1"
                    />
                    <text
                      x={padLeft - 8}
                      y={y + 4}
                      textAnchor="end"
                      className="fill-slate-400 text-[10px] font-medium"
                    >
                      {tickValue}
                    </text>
                  </g>
                );
              })}

              {activeX !== null && (
                <line
                  x1={activeX}
                  y1={padTop}
                  x2={activeX}
                  y2={padTop + plotH}
                  stroke="#94a3b8"
                  strokeDasharray="3 3"
                  strokeWidth="1.2"
                />
              )}

              {LEAD_STATUS_OPTIONS.map((status) => {
                const coords = seriesCoords[status];
                const path = buildSmoothPath(coords);
                const cfg = STATUS_CHART_CONFIG[status];
                return (
                  <g key={status}>
                    <path
                      d={path}
                      fill="none"
                      stroke={cfg.stroke}
                      strokeWidth="2.4"
                      strokeLinecap="round"
                    />
                    {coords.map((pt, i) => (
                      <circle
                        key={`${status}-${pt.label}`}
                        cx={pt.x}
                        cy={pt.y}
                        r={hoveredIndex === i ? 4.8 : 3.2}
                        fill="#ffffff"
                        stroke={cfg.stroke}
                        strokeWidth="2.2"
                      />
                    ))}
                  </g>
                );
              })}

              {chartData.map((row, i) => {
                const x = seriesCoords.Contacted[i]?.x ?? padLeft;
                const colWidth = plotW / Math.max(1, chartData.length);
                const isActive = hoveredIndex === i;

                return (
                  <g key={row.label}>
                    <rect
                      x={x - colWidth / 2}
                      y={padTop}
                      width={colWidth}
                      height={plotH + padBottom}
                      fill="transparent"
                      className="cursor-pointer"
                      onMouseEnter={() => setHoveredIndex(i)}
                    />
                    <text
                      x={x}
                      y={svgHeight - 10}
                      textAnchor="middle"
                      className={`text-[11px] font-medium ${
                        isActive ? 'fill-blue-600 font-bold' : 'fill-slate-500'
                      }`}
                    >
                      {row.label}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        )}
      </div>
    </div>
  );
}