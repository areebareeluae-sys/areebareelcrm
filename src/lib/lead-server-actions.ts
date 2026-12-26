'use server';

import { db } from '@/db';
import { leadcustomer, leads, notifications, users } from '@/db/schema';
import { and, desc, eq,or, inArray, isNotNull, isNull, lt, ne, notInArray } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { cookies } from 'next/headers';
import { hasPermission, type PermissionKey } from '@/lib/rbac'; // apna actual path adjust karein

const syncedDailyKeys = new Set<string>();

async function getSessionUser() {
  const cookieStore = await cookies();
  const userId = cookieStore.get('userId')?.value;
  if (!userId) {
    throw new Error('Unauthorized');
  }

  const [user] = await db
    .select({
      id: users.id,
      name: users.name,
      role: users.role,
      status: users.status,
    })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);

  if (!user || user.status !== 'Active') {
    throw new Error('Unauthorized');
  }

  const rawPermissions = cookieStore.get('userPermissions')?.value;

  return {
    id: user.id,
    name: user.name,
    role: (user.role || '').toLowerCase(),
    rawPermissions,
  };
}

function canUsePermission(
  sessionUser: { role: string; rawPermissions?: string },
  permission: PermissionKey
) {
  return (
    sessionUser.role === 'admin' ||
    hasPermission(sessionUser.rawPermissions, sessionUser.role, permission)
  );
}

function getTodayPktDateStr(): string {
  const shifted = new Date(Date.now() + 5 * 60 * 60 * 1000);
  return shifted.toISOString().split('T')[0];
}

function getOverdueDaysCount(nextFollowupDate: string, todayPkt: string): number {
  const [ty, tm, td] = todayPkt.split('-').map(Number);
  const [fy, fm, fd] = nextFollowupDate.split('-').map(Number);
  if (!ty || !fy) return 1;
  const todayUtc = Date.UTC(ty, tm - 1, td);
  const targetUtc = Date.UTC(fy, fm - 1, fd);
  return Math.max(1, Math.floor((todayUtc - targetUtc) / (1000 * 60 * 60 * 24)));
}

async function insertNewLeadNotification(params: {
  userId: string;
  customerId: string;
  customerName: string;
  customerPhone?: string | null;
  city?: string | null;
  stamp: string;
}) {
  const targetUserId = String(params.userId ?? '').trim();
  if (!targetUserId) return;

  const phonePart = params.customerPhone ? ` (${params.customerPhone})` : '';
  const cityPart = params.city ? ` • ${params.city}` : '';

  await db
    .insert(notifications)
    .values({
      id: `notif_${crypto.randomUUID()}`,
      userId: targetUserId,
      customerId: params.customerId,
      type: 'NEW_LEAD',
      title: 'Nayi Lead Assign Hui Hai',
      message: `Aapko nayi lead assign hui hai: ${params.customerName}${phonePart}${cityPart}.`,
      dedupeKey: `NEW_LEAD:${params.customerId}:${targetUserId}:${params.stamp}`,
      isRead: 0,
      createdAt: params.stamp,
    })
    .onConflictDoNothing();
}

export async function syncDailyOverdueFollowups(forUserId?: string, force = false) {
  const todayPkt = getTodayPktDateStr();
  const cacheKey = `${todayPkt}:${forUserId || 'ALL'}`;

  if (!force && syncedDailyKeys.has(cacheKey)) {
    return;
  }
  syncedDailyKeys.add(cacheKey);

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
    .where(and(...conditions))
    .limit(150);

  for (const lead of overdueLeads) {
    if (!lead.assignedTo || !lead.nextFollowupDate) continue;
    if (lead.nextFollowupDate.toLowerCase() === 'closed / won') continue;

    const daysLate = getOverdueDaysCount(lead.nextFollowupDate, todayPkt);
    const dedupeKey = `OVERDUE:${lead.id}:${lead.assignedTo}:${todayPkt}`;

    await db
      .insert(notifications)
      .values({
        id: `notif_${crypto.randomUUID()}`,
        userId: lead.assignedTo,
        customerId: lead.id,
        type: 'OVERDUE_FOLLOWUP',
        title: 'Follow-up Ka Time Guzar Gaya Hai',
        message: `${lead.fullname} (${lead.phone}) Missed follow-up time (${lead.nextFollowupDate} — ${daysLate} Due Time). Kindly follow up at the earliest.`,
        dedupeKey,
        isRead: 0,
      })
      .onConflictDoNothing();
  }
}

export async function getActiveSalesStaff() {
  const sessionUser = await getSessionUser();
  const canViewAllStaff =
    sessionUser.role === 'admin' || sessionUser.role === 'manager';

  if (!canViewAllStaff) {
    return { isAdmin: false, salesUsers: [] };
  }

  const salesUsers = await db
    .select({
      id: users.id,
      name: users.name,
      email: users.email,
      role: users.role,
    })
    .from(users)
    .where(eq(users.status, 'Active'));

  return { isAdmin: true, salesUsers };
}

export async function getScopedLeadDashboardData(searchQuery = '') {
  const sessionUser = await getSessionUser();
  const isAdmin = sessionUser.role === 'admin';

  const [allSales, customers] = await Promise.all([
    db
      .select({
        id: users.id,
        name: users.name,
        email: users.email,
        status: users.status,
      })
      .from(users)
      .where(eq(users.role, 'sales')),
    isAdmin
      ? db.select().from(leadcustomer).orderBy(desc(leadcustomer.createdAt))
      : db
          .select()
          .from(leadcustomer)
          .where(eq(leadcustomer.assignedTo, sessionUser.id))
          .orderBy(desc(leadcustomer.createdAt)),
  ]);

  syncDailyOverdueFollowups(isAdmin ? undefined : sessionUser.id, false).catch(
    (err) => console.error('Background overdue sync error:', err)
  );

  const salesNameMap = new Map(allSales.map((s) => [s.id, s.name]));
  const activeSalesUsers = isAdmin
    ? allSales
        .filter((s) => s.status === 'Active')
        .map(({ id, name, email }) => ({ id, name, email }))
    : [];

  const q = searchQuery.trim().toLowerCase();
  const filteredCustomers = q
    ? customers.filter(
        (c) =>
          c.fullname.toLowerCase().includes(q) ||
          c.phone.toLowerCase().includes(q) ||
          (c.email && c.email.toLowerCase().includes(q))
      )
    : customers;

  const enrichedCustomers = filteredCustomers.map((c) => ({
    ...c,
    assignedToName: c.assignedTo
      ? salesNameMap.get(c.assignedTo) || 'Assigned'
      : 'Unassigned',
  }));

  const normalizeToDateStr = (val: unknown): string | null => {
    if (!val) return null;
    if (typeof val === 'string') {
      const trimmed = val.trim();
      if (trimmed.toLowerCase() === 'closed / won') return null;
      const match = trimmed.match(/^\d{4}-\d{2}-\d{2}/);
      if (match) return match[0];
      const parsed = new Date(trimmed);
      if (!Number.isNaN(parsed.getTime())) {
        const shifted = new Date(parsed.getTime() + 5 * 60 * 60 * 1000);
        return shifted.toISOString().split('T')[0];
      }
      return null;
    }
    if (val instanceof Date && !Number.isNaN(val.getTime())) {
      const shifted = new Date(val.getTime() + 5 * 60 * 60 * 1000);
      return shifted.toISOString().split('T')[0];
    }
    if (typeof val === 'number') {
      const ms = val < 1e12 ? val * 1000 : val;
      const shifted = new Date(ms + 5 * 60 * 60 * 1000);
      return shifted.toISOString().split('T')[0];
    }
    return null;
  };

  const todayStr = getTodayPktDateStr();

  const candidateCustomerIds = customers
    .filter((cust) => {
      const st = (cust.status || '').trim().toLowerCase();
      return (
        st !== 'won' &&
        st !== 'lost' &&
        cust.nextFollowupDate &&
        cust.nextFollowupDate.toLowerCase() !== 'closed / won'
      );
    })
    .map((cust) => cust.id);

  const relevantFollowups =
    candidateCustomerIds.length > 0
      ? await db
          .select({
            id: leads.id,
            customerId: leads.customerId,
          })
          .from(leads)
          .where(inArray(leads.customerId, candidateCustomerIds))
          .orderBy(desc(leads.createdAt))
      : [];

  const latestFollowupByCustomer = new Map<string, string>();
  for (const f of relevantFollowups) {
    if (!latestFollowupByCustomer.has(f.customerId)) {
      latestFollowupByCustomer.set(f.customerId, f.id);
    }
  }

  const dueLeads = customers
    .filter((cust) => {
      const st = (cust.status || '').trim().toLowerCase();
      return st !== 'won' && st !== 'lost';
    })
    .map((cust) => {
      const normalizedDate = normalizeToDateStr(cust.nextFollowupDate);
      return {
        leadId: latestFollowupByCustomer.get(cust.id) || cust.id,
        customerId: cust.id,
        customerName: cust.fullname || 'Unknown',
        phone: cust.phone || '',
        nextFollowupDate: normalizedDate || '',
      };
    })
    .filter(
      (item) => item.nextFollowupDate !== '' && item.nextFollowupDate <= todayStr
    )
    .sort((a, b) => a.nextFollowupDate.localeCompare(b.nextFollowupDate));

  return {
    allCustomers: enrichedCustomers,
    dueLeads,
    isAdmin,
    salesUsers: activeSalesUsers,
    currentUser: sessionUser,
  };
}

export async function getScopedCustomerHistory(customerId: string) {
  const sessionUser = await getSessionUser();
  const isAdmin = sessionUser.role === 'admin';

  const [customer] = await db
    .select()
    .from(leadcustomer)
    .where(eq(leadcustomer.id, customerId))
    .limit(1);

  if (!customer) return [];
  if (!isAdmin && customer.assignedTo !== sessionUser.id) {
    return [];
  }

  return await db
    .select()
    .from(leads)
    .where(eq(leads.customerId, customerId))
    .orderBy(desc(leads.createdAt));
}

export async function saveScopedLead(formData: FormData) {
  const sessionUser = await getSessionUser();
  const isAdmin = sessionUser.role === 'admin';

  const customerId = String(formData.get('customerId') || '').trim();
  const status = String(formData.get('status') || '').trim();
  const rawNextFollowupDate = String(formData.get('nextFollowupDate') || '').trim();
  const remarks = String(formData.get('remarks') || '').trim();

  const project = String(formData.get('project') || '').trim();
  const rawPriceMin = String(formData.get('priceMin') || '').trim();
  const rawPriceMax = String(formData.get('priceMax') || '').trim();

  if (!customerId || !status || !remarks) {
    throw new Error('Customer, status, and remarks are required.');
  }

  const [customer] = await db
    .select()
    .from(leadcustomer)
    .where(eq(leadcustomer.id, customerId))
    .limit(1);

  if (!customer) {
    throw new Error('Customer not found.');
  }

  if (!isAdmin && customer.assignedTo !== sessionUser.id) {
    throw new Error('Access Denied: You can only update leads assigned to you.');
  }

  const isClosedStatus =
    status.toLowerCase() === 'won' || status.toLowerCase() === 'lost';
  const nextFollowupDate = isClosedStatus
    ? 'Closed / Won'
    : rawNextFollowupDate;

  const parsedPriceMin =
    rawPriceMin !== '' && !Number.isNaN(Number(rawPriceMin))
      ? Number(rawPriceMin)
      : undefined;
  const parsedPriceMax =
    rawPriceMax !== '' && !Number.isNaN(Number(rawPriceMax))
      ? Number(rawPriceMax)
      : undefined;

  await db.insert(leads).values({
    id: `lead_${Date.now()}`,
    customerId,
    remarks,
    status,
    createdBy: sessionUser.id,
    createdByName: sessionUser.name,
  });

  await db
    .update(leadcustomer)
    .set({
      status,
      ...(nextFollowupDate ? { nextFollowupDate } : {}),
      ...(project ? { project } : {}),
      ...(parsedPriceMin !== undefined ? { priceMin: parsedPriceMin } : {}),
      ...(parsedPriceMax !== undefined ? { priceMax: parsedPriceMax } : {}),
    })
    .where(eq(leadcustomer.id, customerId));

  await db
    .update(notifications)
    .set({ isRead: 1 })
    .where(
      and(
        eq(notifications.customerId, customerId),
        eq(notifications.type, 'OVERDUE_FOLLOWUP')
      )
    );

  revalidatePath('/leads');
  revalidatePath('/leads/followup');
  revalidatePath('/leadcustomer/list');
}

export async function getUnassignedLeadsAndSales() {
  const sessionUser = await getSessionUser();

  if (!canUsePermission(sessionUser, 'assign_leads')) {
    return {
      authorized: false,
      unassignedLeads: [],
      salesUsers: [],
    };
  }

  const unassignedLeads = await db
    .select()
    .from(leadcustomer)
    .where(or(isNull(leadcustomer.assignedTo), eq(leadcustomer.assignedTo, '')))
    .orderBy(desc(leadcustomer.createdAt));

  const salesUsers = await db
    .select({
      id: users.id,
      name: users.name,
      email: users.email,
      receiveLeads: users.receiveLeads,
    })
    .from(users)
    .where(and(eq(users.role, 'sales'), eq(users.status, 'Active')));

  return {
    authorized: true,
    unassignedLeads,
    salesUsers,
  };
}

export async function autoAssignLeadsRoundRobin(
  leadIds: string[],
  salesUserIds: string[]
) {
  const sessionUser = await getSessionUser();

  if (!canUsePermission(sessionUser, 'assign_leads')) {
    return { error: 'Unauthorized: Missing assign_leads permission.' };
  }

  if (!leadIds.length) {
    return { error: 'Please select at least one unassigned lead.' };
  }

  if (!salesUserIds.length) {
    return { error: 'Please select at least one sales person.' };
  }

  const validSales = await db
    .select({ id: users.id, name: users.name })
    .from(users)
    .where(
      and(
        inArray(users.id, salesUserIds),
        eq(users.role, 'sales'),
        eq(users.status, 'Active')
      )
    );

  if (!validSales.length) {
    return { error: 'No active sales staff found in selection.' };
  }

  const targetLeads = await db
    .select({
      id: leadcustomer.id,
      fullname: leadcustomer.fullname,
      phone: leadcustomer.phone,
      city: leadcustomer.city,
    })
    .from(leadcustomer)
    .where(
      and(
        inArray(leadcustomer.id, leadIds),
        or(isNull(leadcustomer.assignedTo), eq(leadcustomer.assignedTo, ''))
      )
    );

  const leadMap = new Map(targetLeads.map((l) => [l.id, l]));
  const nowIso = new Date().toISOString();

  for (let i = 0; i < leadIds.length; i++) {
    const leadId = leadIds[i];
    const targetSales = validSales[i % validSales.length];

    await db
      .update(leadcustomer)
      .set({
        assignedTo: targetSales.id,
        assignedBy: sessionUser.name,
        assignedAt: nowIso,
      })
      .where(
        and(
          eq(leadcustomer.id, leadId),
          or(isNull(leadcustomer.assignedTo), eq(leadcustomer.assignedTo, ''))
        )
      );

    const leadInfo = leadMap.get(leadId);
    if (leadInfo) {
      await insertNewLeadNotification({
        userId: targetSales.id,
        customerId: leadInfo.id,
        customerName: leadInfo.fullname,
        customerPhone: leadInfo.phone,
        city: leadInfo.city,
        stamp: `${nowIso}:${i}`,
      });
    }
  }

  revalidatePath('/leads/assign');
  revalidatePath('/leads');
  revalidatePath('/leadcustomer/list');

  return {
    success: true,
    assignedCount: leadIds.length,
    salesCount: validSales.length,
  };
}

export async function getAssignedLeadsAndSales() {
  const sessionUser = await getSessionUser();

  if (!canUsePermission(sessionUser, 'reassign_leads')) {
    return {
      authorized: false,
      assignedLeads: [],
      salesUsers: [],
    };
  }

  const salesUsers = await db
    .select({
      id: users.id,
      name: users.name,
      email: users.email,
      receiveLeads: users.receiveLeads,
    })
    .from(users)
    .where(and(eq(users.role, 'sales'), eq(users.status, 'Active')));

  const allSales = await db
    .select({ id: users.id, name: users.name })
    .from(users)
    .where(eq(users.role, 'sales'));
  const salesMap = new Map(allSales.map((s) => [s.id, s.name]));

  const rows = await db
    .select()
    .from(leadcustomer)
    .where(
      and(isNotNull(leadcustomer.assignedTo), ne(leadcustomer.assignedTo, ''))
    )
    .orderBy(desc(leadcustomer.assignedAt), desc(leadcustomer.createdAt));

  const assignedLeads = rows.map((row) => ({
    ...row,
    assignedTo: row.assignedTo!,
    assignedToName: row.assignedTo
      ? salesMap.get(row.assignedTo) || 'Unknown User'
      : 'Unassigned',
  }));

  return {
    authorized: true,
    assignedLeads,
    salesUsers,
  };
}

export async function reassignLeadsRoundRobin(
  leadIds: string[],
  salesUserIds: string[]
) {
  const sessionUser = await getSessionUser();

  if (!canUsePermission(sessionUser, 'reassign_leads')) {
    return { error: 'Unauthorized: Missing reassign_leads permission.' };
  }

  if (!leadIds.length) {
    return { error: 'Please select at least one lead.' };
  }

  if (!salesUserIds.length) {
    return { error: 'Please select at least one sales person.' };
  }

  const validSales = await db
    .select({ id: users.id, name: users.name })
    .from(users)
    .where(
      and(
        inArray(users.id, salesUserIds),
        eq(users.role, 'sales'),
        eq(users.status, 'Active')
      )
    );

  if (!validSales.length) {
    return { error: 'No active sales staff found in selection.' };
  }

  const existingLeads = await db
    .select({
      id: leadcustomer.id,
      fullname: leadcustomer.fullname,
      phone: leadcustomer.phone,
      city: leadcustomer.city,
      assignedTo: leadcustomer.assignedTo,
    })
    .from(leadcustomer)
    .where(inArray(leadcustomer.id, leadIds));

  const leadMap = new Map(existingLeads.map((l) => [l.id, l]));
  const nowIso = new Date().toISOString();

  for (let i = 0; i < leadIds.length; i++) {
    const leadId = leadIds[i];
    const targetSales = validSales[i % validSales.length];

    await db
      .update(leadcustomer)
      .set({
        assignedTo: targetSales.id,
        assignedBy: sessionUser.name,
        assignedAt: nowIso,
      })
      .where(eq(leadcustomer.id, leadId));

    const leadInfo = leadMap.get(leadId);
    if (leadInfo && leadInfo.assignedTo !== targetSales.id) {
      await insertNewLeadNotification({
        userId: targetSales.id,
        customerId: leadInfo.id,
        customerName: leadInfo.fullname,
        customerPhone: leadInfo.phone,
        city: leadInfo.city,
        stamp: `${nowIso}:${i}`,
      });
    }
  }

  revalidatePath('/leads/assign');
  revalidatePath('/leads/reassign');
  revalidatePath('/leads');
  revalidatePath('/leadcustomer/list');

  return {
    success: true,
    reassignedCount: leadIds.length,
    salesCount: validSales.length,
  };
}

export async function unassignSelectedLeads(leadIds: string[]) {
  const sessionUser = await getSessionUser();

  if (!canUsePermission(sessionUser, 'reassign_leads')) {
    return { error: 'Unauthorized: Missing reassign_leads permission.' };
  }

  if (!leadIds.length) {
    return { error: 'Please select at least one lead to unassign.' };
  }

  await db
    .update(leadcustomer)
    .set({
      assignedTo: null,
      assignedBy: null,
      assignedAt: null,
    })
    .where(inArray(leadcustomer.id, leadIds));

  revalidatePath('/leads/assign');
  revalidatePath('/leads/reassign');
  revalidatePath('/leads');
  revalidatePath('/leadcustomer/list');

  return {
    success: true,
    unassignedCount: leadIds.length,
  };
}