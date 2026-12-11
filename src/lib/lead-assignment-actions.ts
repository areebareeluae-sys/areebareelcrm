'use server';

import { db } from '@/db';
import { leadcustomer, notifications, users } from '@/db/schema';
import { and, eq } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { cookies } from 'next/headers';

async function getSessionAdmin() {
  const cookieStore = await cookies();
  const userId = cookieStore.get('userId')?.value;
  if (!userId) {
    return { error: 'Unauthorized: Please log in.' };
  }

  const [dbUser] = await db
    .select()
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);

  if (!dbUser || dbUser.status !== 'Active') {
    return { error: 'Unauthorized: Account inactive.' };
  }

  if ((dbUser.role || '').toLowerCase() !== 'admin') {
    return { error: 'Access Denied: Only Admin can assign or reassign leads.' };
  }

  return { admin: dbUser };
}

export async function assignLeadToSalesPerson(
  leadId: string,
  salesUserId: string | null
) {
  const auth = await getSessionAdmin();
  if ('error' in auth) {
    return { error: auth.error };
  }

  const [existingLead] = await db
    .select()
    .from(leadcustomer)
    .where(eq(leadcustomer.id, leadId))
    .limit(1);

  if (!existingLead) {
    return { error: 'Lead not found.' };
  }

  let targetSalesId: string | null = null;
  if (salesUserId && salesUserId.trim() !== '') {
    const [salesUser] = await db
      .select()
      .from(users)
      .where(
        and(
          eq(users.id, salesUserId),
          eq(users.status, 'Active'),
          eq(users.role, 'sales')
        )
      )
      .limit(1);

    if (!salesUser) {
      return { error: 'Selected sales person is not active or does not exist.' };
    }
    targetSalesId = salesUser.id;
  }

  const nowIso = new Date().toISOString();

  await db
    .update(leadcustomer)
    .set({
      assignedTo: targetSalesId,
      assignedBy: auth.admin.name,
      assignedAt: nowIso,
    })
    .where(eq(leadcustomer.id, leadId));

  // Sirf us sales user ko notification bhejein jise lead assign hui hai
  if (targetSalesId && targetSalesId !== existingLead.assignedTo) {
    await db
      .insert(notifications)
      .values({
        id: `notif_${crypto.randomUUID()}`,
        userId: targetSalesId,
        customerId: existingLead.id,
        type: 'NEW_LEAD',
        title: 'Nayi Lead Assign Hui Hai',
        message: `Aapko nayi lead assign hui hai: ${existingLead.fullname} (${existingLead.phone})${
          existingLead.city ? ` • ${existingLead.city}` : ''
        }.`,
        dedupeKey: `NEW_LEAD:${existingLead.id}:${targetSalesId}:${nowIso}`,
        isRead: 0,
        createdAt: nowIso,
      })
      .onConflictDoNothing();
  }

  revalidatePath('/leads');
  revalidatePath('/leadcustomer/list');

  return {
    success: true,
    assignedTo: targetSalesId,
    assignedBy: auth.admin.name,
    assignedAt: nowIso,
  };
}