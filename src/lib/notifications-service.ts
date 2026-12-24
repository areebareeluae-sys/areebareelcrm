'use server';

import { db } from '@/db';
import { leadcustomer, notifications, users } from '@/db/schema';
import { and, desc, eq, gte, inArray, isNotNull, lt, ne, notInArray, or } from 'drizzle-orm';
import { cookies } from 'next/headers';

const OVERDUE_LOOKBACK_DAYS = 14;
const syncedDailyKeys = new Set<string>();
const CLOSED_STATUSES = new Set(['won', 'lost', 'cancelled']);

function isClosedLeadStatus(status?: string | null): boolean {
  if (!status) return false;
  return CLOSED_STATUSES.has(String(status).trim().toLowerCase());
}

function getTodayPktDateStr(): string {
  const shifted = new Date(Date.now() + 5 * 60 * 60 * 1000);
  return shifted.toISOString().split('T')[0];
}

function getCutoffPktDateStr(todayPkt: string, lookbackDays: number): string {
  const [y, m, d] = todayPkt.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d - lookbackDays));
  return dt.toISOString().split('T')[0];
}

function normalizeDateStr(val?: string | null): string {
  if (!val) return '';
  const trimmed = String(val).trim();
  if (trimmed.toLowerCase() === 'closed / won') return '';
  const match = trimmed.match(/^\d{4}-\d{2}-\d{2}/);
  if (match) return match[0];
  const parsed = new Date(trimmed);
  if (!Number.isNaN(parsed.getTime())) {
    const shifted = new Date(parsed.getTime() + 5 * 60 * 60 * 1000);
    return shifted.toISOString().split('T')[0];
  }
  return '';
}

function daysOverdueFromPkt(nextFollowupDate: string, todayPkt: string): number {
  const [ty, tm, td] = todayPkt.split('-').map(Number);
  const [fy, fm, fd] = nextFollowupDate.split('-').map(Number);
  if (!ty || !fy) return 1;
  const todayUtc = Date.UTC(ty, tm - 1, td);
  const targetUtc = Date.UTC(fy, fm - 1, fd);
  return Math.max(1, Math.floor((todayUtc - targetUtc) / (1000 * 60 * 60 * 24)));
}

async function resolveUserId(rawTarget: string): Promise<string> {
  const cleaned = String(rawTarget || '').trim();
  if (!cleaned) return '';

  const [u] = await db
    .select({ id: users.id })
    .from(users)
    .where(or(eq(users.id, cleaned), eq(users.name, cleaned)))
    .limit(1);

  return u?.id || cleaned;
}

async function getUserMatchKeys(explicitUserId?: string): Promise<string[]> {
  const cookieStore = await cookies();
  const cookieId = cookieStore.get('userId')?.value
    ? decodeURIComponent(cookieStore.get('userId')!.value).trim()
    : '';
  const cookieName = cookieStore.get('userName')?.value
    ? decodeURIComponent(cookieStore.get('userName')!.value).trim()
    : '';

  const primary = (cookieId || explicitUserId || cookieName || '').trim();
  const keys = new Set<string>();

  if (cookieId) keys.add(cookieId);
  if (explicitUserId?.trim()) keys.add(explicitUserId.trim());
  if (cookieName) keys.add(cookieName);

  if (primary) {
    const [u] = await db
      .select({ id: users.id, name: users.name })
      .from(users)
      .where(or(eq(users.id, primary), eq(users.name, primary)))
      .limit(1);

    if (u?.id) keys.add(u.id);
    if (u?.name) keys.add(u.name);
  }

  return Array.from(keys).filter(Boolean);
}

async function hasExistingDedupeNotification(dedupeKey: string): Promise<boolean> {
  const [existing] = await db
    .select({ id: notifications.id })
    .from(notifications)
    .where(eq(notifications.dedupeKey, dedupeKey))
    .limit(1);

  return Boolean(existing);
}

/**
 * Sirf active leads (Won / Lost / Cancelled ko chhor kar) ke liye ek baar NEW_LEAD notification bhejta hai.
 */
export async function notifyLeadAssignedToUser(params: {
  customerId: string;
  customerName: string;
  customerPhone?: string | null;
  assignedTo: string | null | undefined;
  assignedAt?: string | null;
  nextFollowupDate?: string | null;
  status?: string | null;
}) {
  const rawTarget = String(params.assignedTo ?? '').trim();
  if (!rawTarget) return;

  if (isClosedLeadStatus(params.status)) return;

  const [cust] = await db
    .select({
      status: leadcustomer.status,
      nextFollowupDate: leadcustomer.nextFollowupDate,
    })
    .from(leadcustomer)
    .where(eq(leadcustomer.id, params.customerId))
    .limit(1);

  if (!cust || isClosedLeadStatus(cust.status)) return;

  const todayPkt = getTodayPktDateStr();
  const leadDate =
    normalizeDateStr(params.nextFollowupDate ?? cust.nextFollowupDate) || todayPkt;
  const targetUserId = await resolveUserId(rawTarget);

  if (leadDate < todayPkt) {
    await syncDailyOverdueFollowups(targetUserId, true);
    return;
  }

  // Har lead + user ke liye sirf 1 NEW_LEAD notification
  const dedupeKey = `NEW_LEAD:${params.customerId}:${targetUserId}`;
  if (await hasExistingDedupeNotification(dedupeKey)) return;

  const createdAt = params.assignedAt || new Date().toISOString();
  const phonePart = params.customerPhone ? ` (${params.customerPhone})` : '';

  await db
    .insert(notifications)
    .values({
      id: `notif_${crypto.randomUUID()}`,
      userId: targetUserId,
      customerId: params.customerId,
      type: 'NEW_LEAD',
      title: 'Nayi Lead Assign Hui Hai',
      message: `Aaj ki nayi lead assign hui hai: ${params.customerName}${phonePart}.`,
      dedupeKey,
      isRead: 0,
      createdAt,
    })
    .onConflictDoNothing();
}

/**
 * Overdue follow-up notifications sync karta hai:
 * - Har follow-up date ke liye sirf 1 baar notification
 * - Agar lead ko NEW_LEAD notification ja chuka ho aur nextFollowupDate change na hui ho, to skip karta hai
 */
export async function syncDailyOverdueFollowups(forUserId?: string, force = false) {
  const todayPkt = getTodayPktDateStr();
  const cutoffPkt = getCutoffPktDateStr(todayPkt, OVERDUE_LOOKBACK_DAYS);
  const keys = forUserId ? await getUserMatchKeys(forUserId) : [];
  const cacheKey = `${todayPkt}:${keys[0] || 'ALL'}`;

  if (!force && syncedDailyKeys.has(cacheKey)) {
    return;
  }
  syncedDailyKeys.add(cacheKey);

  const conditions = [
    isNotNull(leadcustomer.assignedTo),
    ne(leadcustomer.assignedTo, ''),
    lt(leadcustomer.nextFollowupDate, todayPkt),
    gte(leadcustomer.nextFollowupDate, cutoffPkt),
    notInArray(leadcustomer.status, [
      'won',
      'lost',
      'Won',
      'Lost',
      'WON',
      'LOST',
      'cancelled',
      'Cancelled',
      'CANCELLED',
    ]),
  ];

  if (keys.length > 0) {
    conditions.push(inArray(leadcustomer.assignedTo, keys));
  }

  const overdueLeads = await db
    .select({
      id: leadcustomer.id,
      fullname: leadcustomer.fullname,
      phone: leadcustomer.phone,
      status: leadcustomer.status,
      nextFollowupDate: leadcustomer.nextFollowupDate,
      assignedTo: leadcustomer.assignedTo,
    })
    .from(leadcustomer)
    .where(and(...conditions))
    .limit(150);

  if (overdueLeads.length === 0) return;

  const leadIds = overdueLeads.map((l) => l.id);
  const existingNewLeadRows = await db
    .select({
      customerId: notifications.customerId,
      userId: notifications.userId,
      createdAt: notifications.createdAt,
    })
    .from(notifications)
    .where(
      and(
        inArray(notifications.customerId, leadIds),
        eq(notifications.type, 'NEW_LEAD')
      )
    );

  // customerId -> set of dates when NEW_LEAD was sent
  const newLeadDatesByCustomer = new Map<string, Set<string>>();
  for (const row of existingNewLeadRows) {
    if (!row.customerId) continue;
    const dateKey = normalizeDateStr(row.createdAt);
    if (!dateKey) continue;
    const existingSet = newLeadDatesByCustomer.get(row.customerId) ?? new Set<string>();
    existingSet.add(dateKey);
    newLeadDatesByCustomer.set(row.customerId, existingSet);
  }

  const rawAssignees = Array.from(
    new Set(overdueLeads.map((l) => String(l.assignedTo || '').trim()).filter(Boolean))
  );

  const userLookupMap = new Map<string, string>();
  if (rawAssignees.length > 0) {
    const matchedUsers = await db
      .select({ id: users.id, name: users.name })
      .from(users)
      .where(or(inArray(users.id, rawAssignees), inArray(users.name, rawAssignees)));

    for (const u of matchedUsers) {
      userLookupMap.set(u.id, u.id);
      userLookupMap.set(u.name, u.id);
    }
  }

  for (const lead of overdueLeads) {
    if (isClosedLeadStatus(lead.status)) continue;

    const rawAssigned = String(lead.assignedTo || '').trim();
    const normalizedDate = normalizeDateStr(lead.nextFollowupDate);
    if (!rawAssigned || !normalizedDate) continue;

    // Agar is lead ke liye NEW_LEAD usi date par bheja gaya tha aur follow-up date change nahi hui to skip karein
    const newLeadDates = newLeadDatesByCustomer.get(lead.id);
    if (newLeadDates?.has(normalizedDate)) {
      continue;
    }

    const targetUserId = userLookupMap.get(rawAssigned) || rawAssigned;
    const dedupeKey = `OVERDUE:${lead.id}:${targetUserId}:${normalizedDate}`;

    if (await hasExistingDedupeNotification(dedupeKey)) continue;

    const daysLate = daysOverdueFromPkt(normalizedDate, todayPkt);

    await db
      .insert(notifications)
      .values({
        id: `notif_${crypto.randomUUID()}`,
        userId: targetUserId,
        customerId: lead.id,
        type: 'OVERDUE_FOLLOWUP',
        title: 'Timeup Lead — Follow-up Ka Time Guzar Gaya Hai',
        message: `${lead.fullname} (${lead.phone}) ka follow-up time guzar gaya hai (${normalizedDate} — ${daysLate} din late). Follow-up complete karein.`,
        dedupeKey,
        isRead: 0,
      })
      .onConflictDoNothing();
  }
}

export async function getUserNotifications(userId?: string) {
  try {
    const keys = await getUserMatchKeys(userId);
    if (keys.length === 0) return [];

    await syncDailyOverdueFollowups(keys[0], false);

    return await db
      .select()
      .from(notifications)
      .where(inArray(notifications.userId, keys))
      .orderBy(desc(notifications.createdAt))
      .limit(100);
  } catch (err) {
    console.error('getUserNotifications error:', err);
    return [];
  }
}

export async function markNotificationAsRead(notificationId: string, userId?: string) {
  const keys = await getUserMatchKeys(userId);
  if (keys.length === 0) return;

  await db
    .update(notifications)
    .set({ isRead: 1 })
    .where(
      and(
        eq(notifications.id, notificationId),
        inArray(notifications.userId, keys)
      )
    );
}

export async function markAllNotificationsAsRead(userId?: string) {
  const keys = await getUserMatchKeys(userId);
  if (keys.length === 0) return;

  await db
    .update(notifications)
    .set({ isRead: 1 })
    .where(inArray(notifications.userId, keys));
}

/**
 * Jab kisi customer ka follow-up ho jaye, to uski Timeup / Overdue notifications read mark karein.
 */
export async function markCustomerFollowupNotificationsRead(customerId: string) {
  if (!customerId) return;

  await db
    .update(notifications)
    .set({ isRead: 1 })
    .where(
      and(
        eq(notifications.customerId, customerId),
        eq(notifications.type, 'OVERDUE_FOLLOWUP')
      )
    );
}