'use server';

import { db } from '@/db';
import { leadcustomer, leads, users } from '@/db/schema';
import { eq, or } from 'drizzle-orm';
import { cookies } from 'next/headers';

const LEAD_STATUS_OPTIONS = [
  'Contacted',
  'Qualified',
  'Visit Booked',
  'Won',
  'Lost',
] as const;

type LeadStatusOption = (typeof LEAD_STATUS_OPTIONS)[number];

export type SalesUserOption = {
  id: string;
  name: string;
  email: string;
  status: string;
};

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
};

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
  const isAdmin = resolvedRole === 'admin';

  return {
    id: resolvedId,
    name: resolvedName,
    role: resolvedRole,
    isAdmin,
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
    Contacted: 0,
    Qualified: 0,
    'Visit Booked': 0,
    Won: 0,
    Lost: 0,
  };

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

    const rawStatus = String(customer.status || '').trim().toLowerCase();
    for (let j = 0; j < LEAD_STATUS_OPTIONS.length; j += 1) {
      const option = LEAD_STATUS_OPTIONS[j];
      if (option.toLowerCase() === rawStatus) {
        statusCounts[option] += 1;
        break;
      }
    }
  }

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
  };
}