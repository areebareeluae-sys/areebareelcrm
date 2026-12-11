'use server';

import { db } from '@/db';
import { leadcustomer, notifications } from '@/db/schema';
import { and, desc, eq, isNotNull, lt, ne, notInArray } from 'drizzle-orm';
import { cookies } from 'next/headers';
function getTodayPktDateStr(): string {
  const shifted = new Date(Date.now() + 5 * 60 * 60 * 1000);
  return shifted.toISOString().split('T')[0];
}

function daysOverdueFromPkt(nextFollowupDate: string, todayPkt: string): number {
  const [ty, tm, td] = todayPkt.split('-').map(Number);
  const [fy, fm, fd] = nextFollowupDate.split('-').map(Number);
  if (!ty || !fy) return 1;
  const todayUtc = Date.UTC(ty, tm - 1, td);
  const targetUtc = Date.UTC(fy, fm - 1, fd);
  const diffDays = Math.floor((todayUtc - targetUtc) / (1000 * 60 * 60 * 24));
  return Math.max(1, diffDays);
}

/**
 * Jab kisi lead ko user assign (ya reassign) ho, to sirf usi assignedTo user ko notification bhejein.
 */
export async function notifyLeadAssignedToUser(params: {
  customerId: string;
  customerName: string;
  customerPhone?: string | null;
  assignedTo: string | null | undefined;
  assignedAt?: string | null;
}) {
  const targetUserId = String(params.assignedTo ?? '').trim();
  if (!targetUserId) return;

  const stamp = params.assignedAt || new Date().toISOString();
  const dedupeKey = `NEW_LEAD:${params.customerId}:${targetUserId}:${stamp}`;
  const phonePart = params.customerPhone ? ` (${params.customerPhone})` : '';

  await db
    .insert(notifications)
    .values({
      id: `notif_${crypto.randomUUID()}`,
      userId: targetUserId,
      customerId: params.customerId,
      type: 'NEW_LEAD',
      title: 'Nayi Lead Assign Hui Hai',
      message: `Aapko nayi lead assign hui hai: ${params.customerName}${phonePart}.`,
      dedupeKey,
      isRead: 0,
    })
    .onConflictDoNothing();
}

/**
 * Jin leads ka nextFollowupDate guzar chuka hai, unki daily notification sirf assignedTo user ko bhejein.
 * Agar userId diya ho to sirf us user ki overdue leads sync hongi.
 */
export async function syncDailyOverdueFollowups(forUserId?: string) {
  const todayPkt = getTodayPktDateStr();

  const conditions = [
    isNotNull(leadcustomer.assignedTo),
    ne(leadcustomer.assignedTo, ''),
    lt(leadcustomer.nextFollowupDate, todayPkt),
    notInArray(leadcustomer.status, ['won', 'lost', 'Won', 'Lost', 'cancelled', 'Cancelled']),
  ];

  if (forUserId) {
    conditions.push(eq(leadcustomer.assignedTo, forUserId));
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

    const daysLate = daysOverdueFromPkt(lead.nextFollowupDate, todayPkt);
    const dedupeKey = `OVERDUE:${lead.id}:${lead.assignedTo}:${todayPkt}`;

    await db
      .insert(notifications)
      .values({
        id: `notif_${crypto.randomUUID()}`,
        userId: lead.assignedTo,
        customerId: lead.id,
        type: 'OVERDUE_FOLLOWUP',
        title: 'Follow-up Ka Time Guzar Gaya Hai',
        message: `${lead.fullname} (${lead.phone}) ka follow-up time guzar gaya hai (${lead.nextFollowupDate} — ${daysLate} din late). Is lead ko follow up karein.`,
        dedupeKey,
        isRead: 0,
      })
      .onConflictDoNothing();
  }
}

/**
 * Logged-in user ki notifications fetch karein (pehle daily overdue check run karke).
 */
export async function getUserNotifications(userId: string) {
  const resolvedId = await resolveUserId(userId);
  if (!userId) return [];

  await syncDailyOverdueFollowups(userId);

  return db
    .select()
    .from(notifications)
    .where(eq(notifications.userId, userId))
    .orderBy(desc(notifications.createdAt))
    .limit(50);
}

export async function markNotificationAsRead(notificationId: string, userId: string) {
  await db
    .update(notifications)
    .set({ isRead: 1 })
    .where(and(eq(notifications.id, notificationId), eq(notifications.userId, userId)));
}

export async function markAllNotificationsAsRead(userId: string) {
  await db
    .update(notifications)
    .set({ isRead: 1 })
    .where(eq(notifications.userId, userId));
}
async function resolveUserId(explicitUserId?: string): Promise<string> {
  if (explicitUserId && explicitUserId.trim()) {
    return explicitUserId.trim();
  }
  const cookieStore = await cookies();
  return cookieStore.get('userId')?.value || '';
}