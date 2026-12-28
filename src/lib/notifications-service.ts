'use server';

import { db } from '@/db';
import { leadcustomer, notifications, users } from '@/db/schema';
import { and, desc, eq, inArray, or } from 'drizzle-orm';
import { cookies } from 'next/headers';

const CLOSED_STATUSES = new Set(['won', 'lost', 'cancelled']);

function isClosedLeadStatus(status?: string | null): boolean {
  if (!status) return false;
  return CLOSED_STATUSES.has(String(status).trim().toLowerCase());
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
    })
    .from(leadcustomer)
    .where(eq(leadcustomer.id, params.customerId))
    .limit(1);

  if (!cust || isClosedLeadStatus(cust.status)) return;

  const targetUserId = await resolveUserId(rawTarget);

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

export async function getUserNotifications(userId?: string) {
  try {
    const keys = await getUserMatchKeys(userId);
    if (keys.length === 0) return [];

    // Sirf NEW_LEAD notifications fetch karega (purani follow-up notifications bhi hide rahengi)
    return await db
      .select()
      .from(notifications)
      .where(
        and(
          inArray(notifications.userId, keys),
          eq(notifications.type, 'NEW_LEAD')
        )
      )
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

// Import errors se bachne ke liye empty stubs (agar kahin aur import ho rahe hon)
export async function syncDailyOverdueFollowups(_forUserId?: string, _force = false) {
  return;
}

export async function markCustomerFollowupNotificationsRead(_customerId: string) {
  return;
}