'use server';

import { db } from '@/db';
import { leadcustomer, notifications, users } from '@/db/schema';
import { and, desc, eq, inArray, isNotNull, lt, ne, notInArray, or } from 'drizzle-orm';
import { cookies } from 'next/headers';

function getTodayPktDateStr(): string {
  const shifted = new Date(Date.now() + 5 * 60 * 60 * 1000);
  return shifted.toISOString().split('T')[0];
}

function normalizeDateStr(val?: string | null): string {
  if (!val) return '';
  const match = String(val).trim().match(/^\d{4}-\d{2}-\d{2}/);
  if (match) return match[0];
  const parsed = new Date(val);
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

/**
 * Sirf tab NEW_LEAD notification bhejta hai jab date aaj (todayPkt) ki ho.
 * Agar date purani ho to syncDailyOverdueFollowups use Timeup Lead ke taur par handle karega.
 */
export async function notifyLeadAssignedToUser(params: {
  customerId: string;
  customerName: string;
  customerPhone?: string | null;
  assignedTo: string | null | undefined;
  assignedAt?: string | null;
  nextFollowupDate?: string | null;
}) {
  const rawTarget = String(params.assignedTo ?? '').trim();
  if (!rawTarget) return;

  const todayPkt = getTodayPktDateStr();
  const leadDate = normalizeDateStr(params.nextFollowupDate) || todayPkt;

  const [u] = await db
    .select({ id: users.id })
    .from(users)
    .where(or(eq(users.id, rawTarget), eq(users.name, rawTarget)))
    .limit(1);

  const targetUserId = u?.id || rawTarget;

  // Agar date current date se purani hai to Timeup Lead notification sync karein
  if (leadDate < todayPkt) {
    await syncDailyOverdueFollowups(targetUserId);
    return;
  }

  const stamp = params.assignedAt || new Date().toISOString();
  const dedupeKey = `NEW_LEAD:${params.customerId}:${targetUserId}:${leadDate}:${stamp}`;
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
      createdAt: stamp,
    })
    .onConflictDoNothing();
}

/**
 * Agar nextFollowupDate current date (todayPkt) se purani hai,
 * to Timeup Lead notification sirf assignedTo user ko bhejein.
 */
export async function syncDailyOverdueFollowups(forUserId?: string) {
  const todayPkt = getTodayPktDateStr();
  const keys = forUserId ? await getUserMatchKeys(forUserId) : [];

  const conditions = [
    isNotNull(leadcustomer.assignedTo),
    ne(leadcustomer.assignedTo, ''),
    lt(leadcustomer.nextFollowupDate, todayPkt),
    notInArray(leadcustomer.status, ['won', 'lost', 'Won', 'Lost', 'cancelled', 'Cancelled']),
  ];

  if (keys.length > 0) {
    conditions.push(inArray(leadcustomer.assignedTo, keys));
  }

  const overdueLeads = await db
    .select({
      id: leadcustomer.id,
      fullname: leadcustomer.fullname,
      phone: leadcustomer.phone,
      nextFollowupDate: leadcustomer.nextFollowupDate,
      assignedTo: leadcustomer.assignedTo,
    })
    .from(leadcustomer)
    .where(and(...conditions));

  for (const lead of overdueLeads) {
    if (!lead.assignedTo || !lead.nextFollowupDate) continue;

    const [u] = await db
      .select({ id: users.id })
      .from(users)
      .where(or(eq(users.id, lead.assignedTo), eq(users.name, lead.assignedTo)))
      .limit(1);

    const targetUserId = u?.id || lead.assignedTo;
    const daysLate = daysOverdueFromPkt(lead.nextFollowupDate, todayPkt);
    const dedupeKey = `OVERDUE:${lead.id}:${targetUserId}:${todayPkt}`;

    await db
      .insert(notifications)
      .values({
        id: `notif_${crypto.randomUUID()}`,
        userId: targetUserId,
        customerId: lead.id,
        type: 'OVERDUE_FOLLOWUP',
        title: 'Timeup Lead — Follow-up Ka Time Guzar Gaya Hai',
        message: `${lead.fullname} (${lead.phone}) ka follow-up time guzar gaya hai (${lead.nextFollowupDate} — ${daysLate} din late). Follow-up complete karein.`,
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

    await syncDailyOverdueFollowups(keys[0]);

    return await db
      .select()
      .from(notifications)
      .where(inArray(notifications.userId, keys))
      .orderBy(desc(notifications.createdAt))
      .limit(200);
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