'use server';

import { db } from '@/db';
import { leadcustomer, leads, users } from '@/db/schema';
import { and, desc, eq, inArray, isNotNull, isNull, ne, or} from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { cookies } from 'next/headers';

async function getSessionUser() {
  const cookieStore = await cookies();
  const userId = cookieStore.get('userId')?.value;
  if (!userId) {
    throw new Error('Unauthorized');
  }

  const [user] = await db
    .select()
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);

  if (!user || user.status !== 'Active') {
    throw new Error('Unauthorized');
  }

  return {
    id: user.id,
    name: user.name,
    role: (user.role || '').toLowerCase(),
  };
}

export async function getActiveSalesStaff() {
  const sessionUser = await getSessionUser();
  const isAdmin = sessionUser.role === 'admin';

  if (!isAdmin) {
    return { isAdmin: false, salesUsers: [] };
  }

  const salesUsers = await db
    .select({
      id: users.id,
      name: users.name,
      email: users.email,
    })
    .from(users)
    .where(and(eq(users.role, 'sales'), eq(users.status, 'Active')));

  return { isAdmin: true, salesUsers };
}

export async function getScopedLeadDashboardData(searchQuery = '') {
  const sessionUser = await getSessionUser();
  const isAdmin = sessionUser.role === 'admin';

  const allSales = await db
    .select({ id: users.id, name: users.name })
    .from(users)
    .where(eq(users.role, 'sales'));
  const salesNameMap = new Map(allSales.map((s) => [s.id, s.name]));

  // Admin ko sari leads; non-admin ko sirf usay assigned leads
  const customers = isAdmin
    ? await db.select().from(leadcustomer).orderBy(desc(leadcustomer.createdAt))
    : await db
        .select()
        .from(leadcustomer)
        .where(eq(leadcustomer.assignedTo, sessionUser.id))
        .orderBy(desc(leadcustomer.createdAt));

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

  const getTodayPktDate = () => {
    const shifted = new Date(Date.now() + 5 * 60 * 60 * 1000);
    return shifted.toISOString().split('T')[0];
  };

  const normalizeToDateStr = (val: unknown): string | null => {
    if (!val) return null;
    if (typeof val === 'string') {
      const trimmed = val.trim();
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

  const todayStr = getTodayPktDate();

  const allFollowups = await db
    .select()
    .from(leads)
    .orderBy(desc(leads.createdAt));

  const latestFollowupByCustomer = new Map<string, string>();
  for (const f of allFollowups) {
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
  const nextFollowupDate = String(formData.get('nextFollowupDate') || '').trim();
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
    status: 'Pending',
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

  revalidatePath('/leads');
  revalidatePath('/leadcustomer/list');
}
export async function getUnassignedLeadsAndSales() {
  const sessionUser = await getSessionUser();
  const isAdmin = sessionUser.role === 'admin';

  if (!isAdmin) {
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
  const isAdmin = sessionUser.role === 'admin';

  if (!isAdmin) {
    return { error: 'Unauthorized: Only Admin can assign leads.' };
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

  const nowIso = new Date().toISOString();

  for (let i = 0; i < leadIds.length; i++) {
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
          eq(leadcustomer.id, leadIds[i]),
          or(isNull(leadcustomer.assignedTo), eq(leadcustomer.assignedTo, ''))
        )
      );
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
  const isAdmin = sessionUser.role === 'admin';

  if (!isAdmin) {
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

  // Unactive/purane sales users ke naam bhi show karne ke liye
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
  const isAdmin = sessionUser.role === 'admin';

  if (!isAdmin) {
    return { error: 'Unauthorized: Only Admin can reassign leads.' };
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

  const nowIso = new Date().toISOString();

  for (let i = 0; i < leadIds.length; i++) {
    const targetSales = validSales[i % validSales.length];

    await db
      .update(leadcustomer)
      .set({
        assignedTo: targetSales.id,
        assignedBy: sessionUser.name,
        assignedAt: nowIso,
      })
      .where(eq(leadcustomer.id, leadIds[i]));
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
  const isAdmin = sessionUser.role === 'admin';

  if (!isAdmin) {
    return { error: 'Unauthorized: Only Admin can unassign leads.' };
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