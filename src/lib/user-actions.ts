'use server';

import { db } from '@/db';
import { users } from '@/db/schema';
import { and, eq, or } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { ROLE_PRESETS } from './rbac';

// 1. Get All Users
export async function getUsers() {
  return await db.select().from(users);
}

// 2. Get Users Eligible for Lead Distribution
export async function getLeadDistributionPool() {
  return await db
    .select()
    .from(users)
    .where(and(eq(users.status, 'Active'), eq(users.receiveLeads, 1)));
}

// 3. Login User Action
export async function loginUser(formData: FormData) {
  const email = (formData.get('email') as string)?.trim();
  const password = formData.get('password') as string;

  try {
    const foundUser = await db
      .select()
      .from(users)
      .where(or(eq(users.email, email), eq(users.name, email)));

    const validUser = foundUser.find((u) => u.password === password);

    if (!validUser) {
      return { error: 'Invalid email or password!' };
    }

    if (validUser.status !== 'Active') {
      return { error: 'Your account is inactive!' };
    }

    const cookieStore = await cookies();
    cookieStore.set('isLoggedIn', 'true', { httpOnly: true, path: '/' });
    cookieStore.set('userId', validUser.id, { httpOnly: true, path: '/' });
    cookieStore.set('userName', validUser.name, { httpOnly: false, path: '/' });
    cookieStore.set('userEmail', validUser.email, { httpOnly: false, path: '/' });
    cookieStore.set('userRole', validUser.role || 'sales', { httpOnly: false, path: '/' });
    cookieStore.set('userPermissions', validUser.permissions || '[]', { httpOnly: false, path: '/' });
    cookieStore.set('userImage', validUser.image || '', { httpOnly: false, path: '/' });
  } catch (err: any) {
    if (err?.message === 'NEXT_REDIRECT' || err?.digest?.startsWith('NEXT_REDIRECT')) {
      throw err;
    }
    console.error('LOGIN ERROR DETAILS:', err);
    return { error: err?.message || 'Something went wrong. Please try again!' };
  }

  redirect('/dashboard');
}

// 4. Logout User Action
export async function logoutUser() {
  const cookieStore = await cookies();
  cookieStore.delete('isLoggedIn');
  cookieStore.delete('userId');
  cookieStore.delete('userName');
  cookieStore.delete('userEmail');
  cookieStore.delete('userRole');
  cookieStore.delete('userPermissions');
  cookieStore.delete('userImage');

  redirect('/');
}

// 5. Add User (with Role, Permissions & Lead Distribution)
export async function addUser(formData: FormData) {
  const name = (formData.get('name') as string)?.trim();
  const email = (formData.get('email') as string)?.trim().toLowerCase();
  const password = formData.get('password') as string;
  const phone = (formData.get('phone') as string)?.trim();
  const country = (formData.get('country') as string)?.trim();
  const role = (formData.get('role') as string) || 'sales';
  const receiveLeads = formData.get('receiveLeads') === 'on' ? 1 : 0;

  const selectedPermissions = formData.getAll('permissions') as string[];
  const permissionsToSave =
    selectedPermissions.length > 0
      ? selectedPermissions
      : ROLE_PRESETS[role] || [];

  const existingUser = await db
    .select()
    .from(users)
    .where(
      or(
        eq(users.email, email),
        eq(users.name, name),
        eq(users.phone, phone)
      )
    );

  if (existingUser.length > 0) {
    console.log('Duplicate User Error: Email, Name, or Phone already exists.');
    return { error: 'Email, Name, or Phone already exists.' };
  }

  await db.insert(users).values({
    id: Date.now().toString(),
    name,
    email,
    password,
    phone,
    country,
    role,
    permissions: JSON.stringify(permissionsToSave),
    receiveLeads,
    status: 'Active',
  });

  revalidatePath('/users');
  revalidatePath('/users/create');
  revalidatePath('/');
  return { success: true };
}

// 6. Update User (with Role, Permissions & Lead Distribution)
export async function updateUser(id: string, formData: FormData) {
  const name = (formData.get('name') as string)?.trim();
  const phone = (formData.get('phone') as string)?.trim();
  const country = (formData.get('country') as string)?.trim();
  const password = formData.get('password') as string;
  const role = (formData.get('role') as string) || 'sales';
  const receiveLeads = formData.get('receiveLeads') === 'on' ? 1 : 0;
  const selectedPermissions = formData.getAll('permissions') as string[];

  const existingUser = await db
    .select()
    .from(users)
    .where(or(eq(users.name, name), eq(users.phone, phone)));

  const duplicate = existingUser.find((u) => u.id !== id);

  if (duplicate) {
    console.log('Duplicate Update Error: Name or Phone already exists.');
    return { error: 'Name or Phone already exists.' };
  }

  await db
    .update(users)
    .set({
      name,
      phone,
      country,
      password,
      role,
      permissions: JSON.stringify(selectedPermissions),
      receiveLeads,
    })
    .where(eq(users.id, id));

  revalidatePath('/users');
  revalidatePath('/users/create');
  return { success: true };
}

// 7. Delete User
export async function deleteUser(id: string) {
  await db.delete(users).where(eq(users.id, id));
  revalidatePath('/users');
  revalidatePath('/users/create');
}