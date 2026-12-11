'use server';

import { db } from '@/db';
import { leadcustomer, leads, users } from '@/db/schema';
import { desc, eq } from 'drizzle-orm';

export async function getLeadFullHistory(customerId: string) {
  const [customerRows, followupRows, allUsers] = await Promise.all([
    db.select().from(leadcustomer).where(eq(leadcustomer.id, customerId)),
    db
      .select()
      .from(leads)
      .where(eq(leads.customerId, customerId))
      .orderBy(desc(leads.createdAt)),
    db.select({ id: users.id, name: users.name }).from(users),
  ]);

  const customer = customerRows[0] || null;
  if (!customer) {
    return { customer: null, followups: [], userMap: {} as Record<string, string> };
  }

  const userMap: Record<string, string> = {};
  for (const u of allUsers) {
    userMap[u.id] = u.name;
  }

  const resolveUser = (idOrName?: string | null) => {
    if (!idOrName) return 'N/A';
    return userMap[idOrName] || idOrName;
  };

  const enrichedFollowups = followupRows.map((item) => ({
    ...item,
    followupByName: item.createdByName?.trim() || resolveUser(item.createdBy),
  }));

  return {
    customer: {
      ...customer,
      createdByNameResolved: resolveUser(customer.createdby),
      assignedToNameResolved: customer.assignedTo ? resolveUser(customer.assignedTo) : 'Unassigned',
      assignedByNameResolved: customer.assignedBy ? resolveUser(customer.assignedBy) : 'N/A',
    },
    followups: enrichedFollowups,
    userMap,
  };
}