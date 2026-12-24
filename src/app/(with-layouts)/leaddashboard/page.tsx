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

type LeadStatusOption =
  | 'New'
  | 'Contacted'
  | 'Qualified'
  | 'Visit Booked'
  | 'Won'
  | 'Lost';
type ReportRange = 'day' | 'weekly' | 'monthly' | 'yearly';

type StatusTrendPoint = {
  label: string;
} & Record<LeadStatusOption, number>;

type RawTrendPoint = {
  label: string;
} & Partial<Record<LeadStatusOption, number>>;

interface CreatedAtLeadRecord {
  createdAt?: string | null;
  status?: string | null;
}

type ExtendedLeadDashboardData = Omit<LeadDashboardData, 'statusCounts'> & {
  statusCounts: Partial<Record<LeadStatusOption, number>> & Record<string, number>;
  statusTrendData?: Partial<Record<ReportRange, RawTrendPoint[]>>;
  leads?: CreatedAtLeadRecord[];
  records?: CreatedAtLeadRecord[];
  leadItems?: CreatedAtLeadRecord[];
};

const LEAD_STATUS_OPTIONS: readonly LeadStatusOption[] = [
  'New',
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
  New: {
    stroke: '#64748b',
    dotClass: 'bg-slate-600',
    chipClass: 'bg-slate-100 text-slate-700 border-slate-300',
  },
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

const INITIAL_DATA: ExtendedLeadDashboardData = {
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
    New: 0,
    Contacted: 0,
    Qualified: 0,
    'Visit Booked': 0,
    Won: 0,
    Lost: 0,
  },
  leads: [],
  statusTrendData: {
    day: [],
    weekly: [],
    monthly: [],
    yearly: [],
  },
};

const STATUS_BADGE_STYLES: Record<string, string> = {
  New: 'bg-slate-100 text-slate-700 border-slate-300',
  Contacted: 'bg-sky-50 text-sky-700 border-sky-200',
  Qualified: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  'Visit Booked': 'bg-amber-50 text-amber-800 border-amber-200',
  Won: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Lost: 'bg-rose-50 text-rose-700 border-rose-200',
};

const CHART_TIMEZONE = 'Asia/Karachi';

function getCookieValue(name: string): string {
  if (typeof document === 'undefined') return '';
  const match = document.cookie
    .split('; ')
    .find((row) => row.startsWith(`${name}=`));
  return match ? decodeURIComponent(match.split('=')[1]) : '';
}

function parseCreatedAt(createdAt?: string | null): Date | null {
  if (!createdAt) return null;
  const raw = String(createdAt).trim();
  const normalized =
    /^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}:\d{2}(\.\d+)?$/.test(raw) &&
    !raw.endsWith('Z')
      ? `${raw.replace(' ', 'T')}Z`
      : raw;
  const dt = new Date(normalized);
  return Number.isNaN(dt.getTime()) ? null : dt;
}

function getZonedDateParts(dt: Date, timeZone = CHART_TIMEZONE) {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    hour12: false,
  });
  const parts = formatter.formatToParts(dt);
  const get = (type: string) =>
    Number(parts.find((p) => p.type === type)?.value ?? 0);
  return {
    year: get('year'),
    month: get('month'),
    day: get('day'),
    hour: get('hour') % 24,
  };
}

function normalizeStatus(status?: string | null): LeadStatusOption | null {
  if (!status) return null;
  const cleaned = status.trim().toLowerCase();
  if (cleaned === 'new') return 'New';
  return (
    LEAD_STATUS_OPTIONS.find((opt) => opt.toLowerCase() === cleaned) ?? null
  );
}

function getStatusCount(
  statusCounts: ExtendedLeadDashboardData['statusCounts'],
  status: LeadStatusOption
): number {
  if (status === 'New') {
    return Number(statusCounts?.New ?? statusCounts?.new ?? 0);
  }
  return Number(statusCounts?.[status] ?? 0);
}

function buildTrendFromCreatedAt(
  records: CreatedAtLeadRecord[],
  range: ReportRange
): StatusTrendPoint[] {
  const nowParts = getZonedDateParts(new Date());

  const createEmptyPoint = (label: string): StatusTrendPoint => ({
    label,
    New: 0,
    Contacted: 0,
    Qualified: 0,
    'Visit Booked': 0,
    Won: 0,
    Lost: 0,
  });

  if (range === 'day') {
    const slots = [
      { label: '00-04h', start: 0, end: 4 },
      { label: '04-08h', start: 4, end: 8 },
      { label: '08-12h', start: 8, end: 12 },
      { label: '12-16h', start: 12, end: 16 },
      { label: '16-20h', start: 16, end: 20 },
      { label: '20-24h', start: 20, end: 24 },
    ];
    const buckets = slots.map((s) => createEmptyPoint(s.label));

    for (const rec of records) {
      const dt = parseCreatedAt(rec.createdAt);
      const st = normalizeStatus(rec.status);
      if (!dt || !st) continue;

      const p = getZonedDateParts(dt);
      const sameDay =
        p.year === nowParts.year &&
        p.month === nowParts.month &&
        p.day === nowParts.day;
      if (!sameDay) continue;

      const idx = slots.findIndex((s) => p.hour >= s.start && p.hour < s.end);
      if (idx >= 0) buckets[idx][st] += 1;
    }
    return buckets;
  }

  if (range === 'weekly') {
    const baseUtc = Date.UTC(nowParts.year, nowParts.month - 1, nowParts.day);
    const days: { key: string; point: StatusTrendPoint }[] = [];

    for (let offset = 6; offset >= 0; offset--) {
      const d = new Date(baseUtc - offset * 86_400_000);
      const year = d.getUTCFullYear();
      const month = d.getUTCMonth() + 1;
      const day = d.getUTCDate();
      const key = `${year}-${month}-${day}`;
      const label = d.toLocaleDateString('en-US', {
        timeZone: 'UTC',
        month: 'short',
        day: '2-digit',
      });
      days.push({ key, point: createEmptyPoint(label) });
    }

    const indexByKey = new Map(days.map((d, i) => [d.key, i]));
    for (const rec of records) {
      const dt = parseCreatedAt(rec.createdAt);
      const st = normalizeStatus(rec.status);
      if (!dt || !st) continue;

      const p = getZonedDateParts(dt);
      const key = `${p.year}-${p.month}-${p.day}`;
      const idx = indexByKey.get(key);
      if (idx !== undefined) days[idx].point[st] += 1;
    }
    return days.map((d) => d.point);
  }

  if (range === 'monthly') {
    const buckets = [
      createEmptyPoint('1-7'),
      createEmptyPoint('8-14'),
      createEmptyPoint('15-21'),
      createEmptyPoint('22-31'),
    ];

    for (const rec of records) {
      const dt = parseCreatedAt(rec.createdAt);
      const st = normalizeStatus(rec.status);
      if (!dt || !st) continue;

      const p = getZonedDateParts(dt);
      if (p.year !== nowParts.year || p.month !== nowParts.month) continue;

      const idx = p.day <= 7 ? 0 : p.day <= 14 ? 1 : p.day <= 21 ? 2 : 3;
      buckets[idx][st] += 1;
    }
    return buckets;
  }

  const months = [
    'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
    'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
  ];
  const buckets = months.map((m) => createEmptyPoint(m));

  for (const rec of records) {
    const dt = parseCreatedAt(rec.createdAt);
    const st = normalizeStatus(rec.status);
    if (!dt || !st) continue;

    const p = getZonedDateParts(dt);
    if (p.year === nowParts.year) {
      buckets[p.month - 1][st] += 1;
    }
  }
  return buckets;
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
  const remainder = total - floored.reduce((a, b) => a + b, 0);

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
  const [hiddenStatuses, setHiddenStatuses] = useState<Set<LeadStatusOption>>(
    () => new Set()
  );
  const [data, setData] = useState<ExtendedLeadDashboardData>(INITIAL_DATA);
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    let active = true;

    const cookieUserId = getCookieValue('userId');
    const cookieRole = (
      getCookieValue('userRole') || getCookieValue('role')
    ).toLowerCase();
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
          setData(result as ExtendedLeadDashboardData);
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

  const toggleStatusVisibility = (status: LeadStatusOption) => {
    setHiddenStatuses((prev) => {
      const next = new Set(prev);
      if (next.has(status)) {
        next.delete(status);
      } else if (next.size < LEAD_STATUS_OPTIONS.length - 1) {
        next.add(status);
      }
      return next;
    });
  };

  const visibleStatuses = useMemo(
    () => LEAD_STATUS_OPTIONS.filter((s) => !hiddenStatuses.has(s)),
    [hiddenStatuses]
  );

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

  const rawRecords = data.leads ?? data.records ?? data.leadItems ?? [];
  const hasCreatedAtRecords = rawRecords.some((r) => Boolean(r.createdAt));

  const chartData: StatusTrendPoint[] = useMemo(() => {
    const apiTrend = data.statusTrendData?.[reportRange];
    if (apiTrend?.length) {
      return apiTrend.map((pt) => ({
        label: pt.label,
        New: pt.New ?? 0,
        Contacted: pt.Contacted ?? 0,
        Qualified: pt.Qualified ?? 0,
        'Visit Booked': pt['Visit Booked'] ?? 0,
        Won: pt.Won ?? 0,
        Lost: pt.Lost ?? 0,
      }));
    }

    if (hasCreatedAtRecords) {
      return buildTrendFromCreatedAt(rawRecords, reportRange);
    }

    const labelsByRange: Record<ReportRange, string[]> = {
      day: ['00-04h', '04-08h', '08-12h', '12-16h', '16-20h', '20-24h'],
      weekly: ['Day 1', 'Day 2', 'Day 3', 'Day 4', 'Day 5', 'Day 6', 'Day 7'],
      monthly: ['1-7', '8-14', '15-21', '22-31'],
      yearly: ['Q1', 'Q2', 'Q3', 'Q4'],
    };

    const labels = labelsByRange[reportRange];
    const perStatusBuckets: Record<LeadStatusOption, number[]> = {
      New: distributeCount(
        getStatusCount(data.statusCounts, 'New'),
        labels.map((_, i) => ((i * 2 + 1) % 5) + 1)
      ),
      Contacted: distributeCount(
        getStatusCount(data.statusCounts, 'Contacted'),
        labels.map((_, i) => ((i * 2 + 3) % 5) + 1)
      ),
      Qualified: distributeCount(
        getStatusCount(data.statusCounts, 'Qualified'),
        labels.map((_, i) => ((i * 3 + 1) % 4) + 1)
      ),
      'Visit Booked': distributeCount(
        getStatusCount(data.statusCounts, 'Visit Booked'),
        labels.map((_, i) => ((i + 2) % 4) + 1)
      ),
      Won: distributeCount(
        getStatusCount(data.statusCounts, 'Won'),
        labels.map((_, i) => (i === labels.length - 1 ? 3 : (i % 2) + 1))
      ),
      Lost: distributeCount(
        getStatusCount(data.statusCounts, 'Lost'),
        labels.map((_, i) => ((i * 2 + 1) % 4) + 1)
      ),
    };

    return labels.map((label, i) => ({
      label,
      New: perStatusBuckets.New[i],
      Contacted: perStatusBuckets.Contacted[i],
      Qualified: perStatusBuckets.Qualified[i],
      'Visit Booked': perStatusBuckets['Visit Booked'][i],
      Won: perStatusBuckets.Won[i],
      Lost: perStatusBuckets.Lost[i],
    }));
  }, [data, rawRecords, hasCreatedAtRecords, reportRange]);

  const rangeStatusCounts = useMemo(() => {
    const totals: Record<LeadStatusOption, number> = {
      New: 0,
      Contacted: 0,
      Qualified: 0,
      'Visit Booked': 0,
      Won: 0,
      Lost: 0,
    };

    for (const row of chartData) {
      for (const status of LEAD_STATUS_OPTIONS) {
        totals[status] += row[status] ?? 0;
      }
    }

    return totals;
  }, [chartData]);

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
      for (const st of visibleStatuses) {
        if (row[st] > maxVal) maxVal = row[st];
      }
    }
    return maxVal;
  }, [chartData, visibleStatuses]);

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
    hoveredIndex !== null && seriesCoords.New[hoveredIndex]
      ? seriesCoords.New[hoveredIndex].x
      : null;

  const tooltipLeftPct = useMemo(() => {
    if (activeX === null) return 50;
    const rawPct = (activeX / svgWidth) * 100;
    if (rawPct < 18) return 18;
    if (rawPct > 82) return 82;
    return rawPct;
  }, [activeX, svgWidth]);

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

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-6">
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
                {loading ? '—' : getStatusCount(data.statusCounts, status)}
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
              {scopeLabel} — Grouped by createdAt (PKT)
              {!hasCreatedAtRecords && !data.statusTrendData?.[reportRange]?.length
                ? ' (estimated from totals)'
                : ''}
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

        {/* Clickable All Statuses Legend Chips (including New) */}
        <div className="mb-4 flex flex-wrap items-center gap-2 text-xs font-semibold">
          {LEAD_STATUS_OPTIONS.map((status) => {
            const isHidden = hiddenStatuses.has(status);
            const overallTotal = getStatusCount(data.statusCounts, status);
            return (
              <button
                key={status}
                type="button"
                onClick={() => toggleStatusVisibility(status)}
                aria-pressed={!isHidden}
                title={`Total overall: ${overallTotal}`}
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 transition ${
                  isHidden
                    ? 'border-slate-200 bg-slate-100 text-slate-400 line-through opacity-70'
                    : STATUS_CHART_CONFIG[status].chipClass
                }`}
              >
                <span
                  className={`h-2 w-2 rounded-full ${STATUS_CHART_CONFIG[status].dotClass}`}
                />
                {status}: {loading ? '—' : rangeStatusCounts[status]}
              </button>
            );
          })}
        </div>

        {loading ? (
          <div className="flex h-64 items-center justify-center rounded-xl bg-slate-50 text-xs text-gray-400">
            Loading report...
          </div>
        ) : (
          <div className="relative w-full overflow-hidden rounded-xl border border-slate-100 bg-gradient-to-b from-slate-50/70 to-white p-2">
            {activePoint && activeX !== null && (
              <div
                style={{ left: `${tooltipLeftPct}%` }}
                className="pointer-events-none absolute top-2 z-10 w-44 -translate-x-1/2 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-[11px] text-white shadow-lg"
              >
                <p className="mb-1 font-bold text-slate-100">
                  {activePoint.label}
                </p>
                {visibleStatuses.map((status) => (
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

              {visibleStatuses.map((status) => {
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
                const x = seriesCoords.New[i]?.x ?? padLeft;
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