'use server';

import { db } from '@/db';
import { leadcustomer, leads, notifications } from '@/db/schema';
import { eq, desc, or, and, notInArray, like, lt, lte, isNotNull, ne, SQL } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { randomUUID } from 'crypto';
import { sendMetaCapiEvent } from '@/lib/meta-capi';

type DueLeadItem = {
  leadId: string;
  customerId: string;
  customerName: string;
  phone: string;
  remarks: string | null;
  nextFollowupDate: string | null;
  status: string | null;
};

// Get local date string YYYY-MM-DD safely
function getTodayDate() {
  const d = new Date();
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function getOverdueDays(nextFollowupDate: string, todayStr: string): number {
  const [ty, tm, td] = todayStr.split('-').map(Number);
  const [fy, fm, fd] = nextFollowupDate.split('-').map(Number);
  if (!ty || !fy) return 1;
  const todayUtc = Date.UTC(ty, tm - 1, td);
  const targetUtc = Date.UTC(fy, fm - 1, fd);
  return Math.max(1, Math.floor((todayUtc - targetUtc) / (1000 * 60 * 60 * 24)));
}

async function syncOverdueNotificationsForToday(todayStr: string) {
  const excludedStatuses = ['lost', 'won', 'Lost', 'Won', 'cancelled', 'Cancelled'];

  const overdueRows = await db
    .select({
      id: leadcustomer.id,
      fullname: leadcustomer.fullname,
      phone: leadcustomer.phone,
      nextFollowupDate: leadcustomer.nextFollowupDate,
      assignedTo: leadcustomer.assignedTo,
    })
    .from(leadcustomer)
    .where(
      and(
        isNotNull(leadcustomer.assignedTo),
        ne(leadcustomer.assignedTo, ''),
        notInArray(leadcustomer.status, excludedStatuses),
        lt(leadcustomer.nextFollowupDate, todayStr)
      )
    )
    .all();

  for (const row of overdueRows) {
    if (!row.assignedTo || !row.nextFollowupDate) continue;

    const daysLate = getOverdueDays(row.nextFollowupDate, todayStr);
    const dedupeKey = `OVERDUE:${row.id}:${row.assignedTo}:${todayStr}`;

    await db
      .insert(notifications)
      .values({
        id: `notif_${randomUUID()}`,
        userId: row.assignedTo,
        customerId: row.id,
        type: 'OVERDUE_FOLLOWUP',
        title: 'Follow-up Ka Time Guzar Gaya Hai',
        message: `${row.fullname} (${row.phone}) ka follow-up time guzar gaya hai (${row.nextFollowupDate} — ${daysLate} din late). Is lead ko follow up karein.`,
        dedupeKey,
        isRead: 0,
      })
      .onConflictDoNothing();
  }
}

export async function getDashboardData(searchQuery?: string) {
  const today = getTodayDate();
  const excludedStatuses = ['lost', 'won', 'Lost', 'Won'];

  // Jin leads ka follow-up time guzar chuka hai, unki daily notification sirf assignedTo user ko bhejein
  await syncOverdueNotificationsForToday(today);

  const customerConditions: (SQL | undefined)[] = [
    notInArray(leadcustomer.status, excludedStatuses),
  ];

  if (searchQuery && searchQuery.trim() !== '') {
    const q = `%${searchQuery.trim()}%`;
    customerConditions.push(
      or(
        like(leadcustomer.fullname, q),
        like(leadcustomer.phone, q),
        like(leadcustomer.id, q)
      )
    );
  }

  const allCustomers = await db
    .select()
    .from(leadcustomer)
    .where(and(...customerConditions))
    .all();

  // Aaj aur aaj se pehle ki due dates wale active customers (lost/won ke ilawa)
  const rawDueLeads = await db
    .select()
    .from(leadcustomer)
    .where(
      and(
        notInArray(leadcustomer.status, excludedStatuses),
        lte(leadcustomer.nextFollowupDate, today)
      )
    )
    .orderBy(desc(leadcustomer.createdAt))
    .all();

  const dueLeads: DueLeadItem[] = rawDueLeads.map((c) => ({
    leadId: c.id,
    customerId: c.id,
    customerName: c.fullname,
    phone: c.phone,
    remarks: null,
    nextFollowupDate: c.nextFollowupDate,
    status: c.status,
  }));

  return { allCustomers, dueLeads };
}

export async function getCustomerHistory(customerId: string) {
  if (!customerId) return [];

  // Leads table khatam hone ki wajah se empty array ya customer record return karein
  const customer = await db.select().from(leads).where(eq(leads.customerId, customerId)).all();
  return customer;
}

export async function saveLead(formData: FormData) {
  const customerId = formData.get('customerId') as string;
  const remarks = formData.get('remarks') as string;
  const nextFollowupDate = formData.get('nextFollowupDate') as string;
  const status = (formData.get('status') as string) || 'Contacted';

  if (!customerId || !remarks || !nextFollowupDate || !status) {
    throw new Error('Enter all required fields: Customer, Status, Remarks, Next Follow-up Date.');
  }

  // 1. Update se pehle customer ka current data aur purana status fetch karein
  const existingCustomers = await db
    .select()
    .from(leadcustomer)
    .where(eq(leadcustomer.id, customerId))
    .limit(1);

  const customer = existingCustomers[0];
  if (!customer) {
    throw new Error('Customer not found');
  }

  const previousStatus = customer.status;

  // 2. leadcustomer table mein nextFollowupDate aur status update karein
  await db
    .update(leadcustomer)
    .set({
      nextFollowupDate,
      status,
    })
    .where(eq(leadcustomer.id, customerId));

  // 3. leads history table mein naya record insert karein
  await db.insert(leads).values({
    id: randomUUID(),
    customerId,
    remarks,
    status,
    createdBy: 'Admin',
    createdAt: new Date().toISOString(),
  });

  // Is lead ki purani unread overdue notifications read mark karein
  await db
    .update(notifications)
    .set({ isRead: 1 })
    .where(
      and(
        eq(notifications.customerId, customerId),
        eq(notifications.type, 'OVERDUE_FOLLOWUP')
      )
    );

  // 4. Genuine stage change par Meta CAPI event bhejein
  if (previousStatus !== status) {
    try {
      if (status === 'Qualified') {
        await sendMetaCapiEvent({
          customer,
          eventName: 'QualifiedLead',
          stageKey: 'Qualified',
        });
      } else if (status === 'Visit Booked') {
        await sendMetaCapiEvent({
          customer,
          eventName: 'Schedule',
          stageKey: 'Visit Booked',
        });
      } else if (status === 'Won') {
        await sendMetaCapiEvent({
          customer,
          eventName: 'Purchase',
          stageKey: 'Won',
          value: 1,
          currency: 'PKR',
        });
      }
    } catch (capiError) {
      console.error('Meta CAPI stage event error:', capiError);
    }
  }

  revalidatePath('/leads');
}