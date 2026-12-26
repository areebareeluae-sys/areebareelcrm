'use server';

import { db } from '@/db';
import { leadcustomer, leads, users } from '@/db/schema';
import { eq, or } from 'drizzle-orm';
import { cookies } from 'next/headers';

const LEAD_STATUS_OPTIONS = [
  'New',
  'Contacted',
  'Qualified',
  'Visit Booked',
  'Won',
  'Lost',
] as const;

type LeadStatusOption = (typeof LEAD_STATUS_OPTIONS)[number];
export type ReportRange = 'day' | 'weekly' | 'monthly' | 'yearly';

export type SalesUserOption = {
  id: string;
  name: string;
  email: string;
  status: string;
};

export type LeadTrendRecord = {
  createdAt: string | null;
  status: string | null;
};

export type StatusTrendPoint = {
  label: string;
} & Record<LeadStatusOption, number>;

export type LeadDashboardData = {
  isAdmin: boolean;
  currentUserId: string;
  currentUserName: string;
  salesUsers: SalesUserOption[];
  selectedUserId: string;
  totalLeads: number;
  assignedLeads: number;
  unassignedLeads: number;
  noFollowupLeads: number;
  assignedNoFollowupLeads: number;
  statusCounts: Record<LeadStatusOption, number>;
  leads: LeadTrendRecord[];
  statusTrendData: Record<ReportRange, StatusTrendPoint[]>;
};

const CHART_TIMEZONE = 'Asia/Karachi';

function parseCreatedAtDate(createdAt?: string | null): Date | null {
  if (!createdAt) return null;
  const raw = String(createdAt).trim();
  const normalized =
    /^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}:\d{2}(\.\d+)?$/.test(raw) && !raw.endsWith('Z')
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
  return LEAD_STATUS_OPTIONS.find((opt) => opt.toLowerCase() === cleaned) ?? null;
}

function buildStatusTrendByRange(
  records: LeadTrendRecord[]
): Record<ReportRange, StatusTrendPoint[]> {
  const nowParts = getZonedDateParts(new Date());

  const emptyPoint = (label: string): StatusTrendPoint => ({
    label,
    New: 0,
    Contacted: 0,
    Qualified: 0,
    'Visit Booked': 0,
    Won: 0,
    Lost: 0,
  });

  // 1. Day (Asia/Karachi ke 4-hour slots)
  const daySlots = [
    { label: '00-04h', start: 0, end: 4 },
    { label: '04-08h', start: 4, end: 8 },
    { label: '08-12h', start: 8, end: 12 },
    { label: '12-16h', start: 12, end: 16 },
    { label: '16-20h', start: 16, end: 20 },
    { label: '20-24h', start: 20, end: 24 },
  ];
  const dayBuckets = daySlots.map((s) => emptyPoint(s.label));

  // 2. Weekly (pichle 7 din)
  const baseUtc = Date.UTC(nowParts.year, nowParts.month - 1, nowParts.day);
  const weeklyEntries: { key: string; point: StatusTrendPoint }[] = [];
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
    weeklyEntries.push({ key, point: emptyPoint(label) });
  }
  const weeklyIndex = new Map(weeklyEntries.map((e, i) => [e.key, i]));

  // 3. Monthly (current month ke 4 date buckets)
  const monthlyBuckets = [
    emptyPoint('1-7'),
    emptyPoint('8-14'),
    emptyPoint('15-21'),
    emptyPoint('22-31'),
  ];

  // 4. Yearly (current year ke 12 months)
  const monthLabels = [
    'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
    'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
  ];
  const yearlyBuckets = monthLabels.map((m) => emptyPoint(m));

  for (const rec of records) {
    const dt = parseCreatedAtDate(rec.createdAt);
    const st = normalizeStatus(rec.status);
    if (!dt || !st) continue;

    const p = getZonedDateParts(dt);

    // Day
    if (
      p.year === nowParts.year &&
      p.month === nowParts.month &&
      p.day === nowParts.day
    ) {
      const slotIdx = daySlots.findIndex((s) => p.hour >= s.start && p.hour < s.end);
      if (slotIdx >= 0) dayBuckets[slotIdx][st] += 1;
    }

    // Weekly
    const wKey = `${p.year}-${p.month}-${p.day}`;
    const wIdx = weeklyIndex.get(wKey);
    if (wIdx !== undefined) weeklyEntries[wIdx].point[st] += 1;

    // Monthly
    if (p.year === nowParts.year && p.month === nowParts.month) {
      const mIdx = p.day <= 7 ? 0 : p.day <= 14 ? 1 : p.day <= 21 ? 2 : 3;
      monthlyBuckets[mIdx][st] += 1;
    }

    // Yearly
    if (p.year === nowParts.year) {
      yearlyBuckets[p.month - 1][st] += 1;
    }
  }

  return {
    day: dayBuckets,
    weekly: weeklyEntries.map((e) => e.point),
    monthly: monthlyBuckets,
    yearly: yearlyBuckets,
  };
}

async function getSessionUserInfo(explicitUserId?: string) {
  const cookieStore = await cookies();
  const cookieId = cookieStore.get('userId')?.value
    ? decodeURIComponent(cookieStore.get('userId')!.value).trim()
    : '';
  const cookieName = cookieStore.get('userName')?.value
    ? decodeURIComponent(cookieStore.get('userName')!.value).trim()
    : '';
  const cookieRole = cookieStore.get('userRole')?.value
    ? decodeURIComponent(cookieStore.get('userRole')!.value).trim().toLowerCase()
    : '';

  const lookupKey = (explicitUserId || cookieId || cookieName || '').trim();
  let dbUser: { id: string; name: string; role: string } | undefined;

  if (lookupKey) {
    const [found] = await db
      .select({
        id: users.id,
        name: users.name,
        role: users.role,
      })
      .from(users)
      .where(or(eq(users.id, lookupKey), eq(users.name, lookupKey)))
      .limit(1);
    dbUser = found;
  }

  const resolvedId = dbUser?.id || cookieId || explicitUserId || '';
  const resolvedName = dbUser?.name || cookieName || '';
  const resolvedRole = (dbUser?.role || cookieRole || 'sales').toLowerCase();
  const canViewAllLeads =
    resolvedRole === 'admin' || resolvedRole === 'manager';

  return {
    id: resolvedId,
    name: resolvedName,
    role: resolvedRole,
    isAdmin: canViewAllLeads,
  };
}

export async function getLeadDashboardData(
  selectedUserId: string = 'ALL',
  explicitUserId?: string
): Promise<LeadDashboardData> {
  const sessionUser = await getSessionUserInfo(explicitUserId);

  const [salesUsersRows, allCustomers, followupRows] = await Promise.all([
    sessionUser.isAdmin
      ? db
          .select({
            id: users.id,
            name: users.name,
            email: users.email,
            status: users.status,
          })
          .from(users)
          .where(eq(users.role, 'sales'))
      : Promise.resolve([]),
    db
      .select({
        id: leadcustomer.id,
        status: leadcustomer.status,
        assignedTo: leadcustomer.assignedTo,
        createdby: leadcustomer.createdby,
        createdAt: leadcustomer.createdAt,
      })
      .from(leadcustomer),
    db
      .select({
        customerId: leads.customerId,
      })
      .from(leads),
  ]);

  const salesUsers: SalesUserOption[] = [...salesUsersRows].sort((a, b) =>
    a.name.localeCompare(b.name)
  );

  const customersWithFollowup = new Set<string>();
  for (let i = 0; i < followupRows.length; i += 1) {
    const cid = String(followupRows[i].customerId || '').trim();
    if (cid) customersWithFollowup.add(cid);
  }

  let scopedCustomers = allCustomers;
  let effectiveSelectedUser = 'ALL';

  if (sessionUser.isAdmin) {
    const normalizedFilter = (selectedUserId || 'ALL').trim();
    effectiveSelectedUser = normalizedFilter;

    if (normalizedFilter !== 'ALL') {
      const matchedUser = salesUsers.find(
        (u) => u.id === normalizedFilter || u.name === normalizedFilter
      );
      const matchSet = new Set<string>([normalizedFilter]);
      if (matchedUser?.id) matchSet.add(matchedUser.id);
      if (matchedUser?.name) matchSet.add(matchedUser.name);

      scopedCustomers = allCustomers.filter((c) => {
        const assigned = String(c.assignedTo || '').trim();
        return assigned.length > 0 && matchSet.has(assigned);
      });
    }
  } else {
    effectiveSelectedUser = sessionUser.id || sessionUser.name || 'SELF';
    const selfKeys = new Set<string>();
    if (sessionUser.id) selfKeys.add(sessionUser.id.trim());
    if (sessionUser.name) selfKeys.add(sessionUser.name.trim());

    scopedCustomers = allCustomers.filter((c) => {
      const assigned = String(c.assignedTo || '').trim();
      const creator = String(c.createdby || '').trim();
      return (
        (assigned.length > 0 && selfKeys.has(assigned)) ||
        (creator.length > 0 && selfKeys.has(creator))
      );
    });
  }

  let assignedLeads = 0;
  let unassignedLeads = 0;
  let noFollowupLeads = 0;
  let assignedNoFollowupLeads = 0;

  const statusCounts: Record<LeadStatusOption, number> = {
    New: 0,
    Contacted: 0,
    Qualified: 0,
    'Visit Booked': 0,
    Won: 0,
    Lost: 0,
  };

  const trendRecords: LeadTrendRecord[] = [];

  for (let i = 0; i < scopedCustomers.length; i += 1) {
    const customer = scopedCustomers[i];
    const isAssigned = String(customer.assignedTo || '').trim().length > 0;
    const hasFollowup = customersWithFollowup.has(customer.id);

    if (isAssigned) {
      assignedLeads += 1;
      if (!hasFollowup) {
        assignedNoFollowupLeads += 1;
      }
    } else {
      unassignedLeads += 1;
    }

    if (!hasFollowup) {
      noFollowupLeads += 1;
    }

    const matchedStatus = normalizeStatus(customer.status);
    if (matchedStatus) {
      statusCounts[matchedStatus] += 1;
    }

    trendRecords.push({
      createdAt: customer.createdAt ?? null,
      status: customer.status ?? null,
    });
  }

  const statusTrendData = buildStatusTrendByRange(trendRecords);

  return {
    isAdmin: sessionUser.isAdmin,
    currentUserId: sessionUser.id,
    currentUserName: sessionUser.name,
    salesUsers: sessionUser.isAdmin ? salesUsers : [],
    selectedUserId: effectiveSelectedUser,
    totalLeads: scopedCustomers.length,
    assignedLeads,
    unassignedLeads,
    noFollowupLeads,
    assignedNoFollowupLeads,
    statusCounts,
    leads: trendRecords,
    statusTrendData,
  };
}