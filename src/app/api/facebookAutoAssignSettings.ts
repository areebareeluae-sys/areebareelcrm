'use server';

import { db } from '@/db';
import { systemSettings, users } from '@/db/schema';
import { and, asc, eq, inArray } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { cookies } from 'next/headers';

const OVERALL_TOGGLE_KEY = 'meta_auto_assign_enabled';

async function requireAdmin() {
  const cookieStore = await cookies();
  const userId = cookieStore.get('userId')?.value;
  if (!userId) throw new Error('Unauthorized');

  const [user] = await db
    .select()
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);

  if (
    !user ||
    user.status !== 'Active' ||
    (user.role || '').toLowerCase() !== 'admin'
  ) {
    throw new Error('Unauthorized');
  }
  return user;
}

export async function getOverallMetaAutoAssignStatus(): Promise<boolean> {
  const [row] = await db
    .select()
    .from(systemSettings)
    .where(eq(systemSettings.key, OVERALL_TOGGLE_KEY))
    .limit(1);

  if (!row) return false;
  return row.value === 'true' || row.value === '1';
}

export async function getMetaDistributionSettings() {
  await requireAdmin();

  const isOverallOn = await getOverallMetaAutoAssignStatus();

  const salesUsers = await db
    .select({
      id: users.id,
      name: users.name,
      email: users.email,
      phone: users.phone,
      metaleadsdistributon: users.metaleadsdistributon,
    })
    .from(users)
    .where(and(eq(users.role, 'sales'), eq(users.status, 'Active')))
    .orderBy(asc(users.name));

  const formatted = salesUsers.map((u) => ({
    ...u,
    selected:
      typeof u.metaleadsdistributon === 'boolean'
        ? u.metaleadsdistributon
        : Number(u.metaleadsdistributon) === 1,
  }));

  return {
    isOverallOn,
    salesUsers: formatted,
  };
}

export async function saveMetaDistributionSettings(input: {
  enabled: boolean;
  selectedUserIds: string[];
}) {
  await requireAdmin();

  const nowIso = new Date().toISOString();
  const valueStr = input.enabled ? 'true' : 'false';

  // 1. Overall ON/OFF state database mein save karein
  const [existing] = await db
    .select()
    .from(systemSettings)
    .where(eq(systemSettings.key, OVERALL_TOGGLE_KEY))
    .limit(1);

  if (existing) {
    await db
      .update(systemSettings)
      .set({ value: valueStr, updatedAt: nowIso })
      .where(eq(systemSettings.key, OVERALL_TOGGLE_KEY));
  } else {
    await db.insert(systemSettings).values({
      key: OVERALL_TOGGLE_KEY,
      value: valueStr,
      updatedAt: nowIso,
    });
  }

  // 2. Selected sales users ka metaleadsdistributon update karein
  await db
    .update(users)
    .set({ metaleadsdistributon: 0 as any })
    .where(and(eq(users.role, 'sales'), eq(users.status, 'Active')));

  if (input.selectedUserIds.length > 0) {
    await db
      .update(users)
      .set({ metaleadsdistributon: 1 as any })
      .where(
        and(
          inArray(users.id, input.selectedUserIds),
          eq(users.role, 'sales'),
          eq(users.status, 'Active')
        )
      );
  }

  revalidatePath('/leads/meta-distribution');
  return { success: true, enabled: input.enabled };
}