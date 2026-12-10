'use server';

import { db } from '@/db';
import { leadcustomer } from '@/db/schema';
import { revalidatePath } from 'next/cache';
import { cookies } from 'next/headers';
import { randomUUID } from 'crypto';

// Login cookies se current user ki ID, Name aur Role nikalne ka function
async function getCurrentUser() {
  const cookieStore = await cookies();
  const isLoggedIn = cookieStore.get('isLoggedIn')?.value;
  const userId = cookieStore.get('userId')?.value;
  const userName = cookieStore.get('userName')?.value || '';
  const userRole = cookieStore.get('userRole')?.value || 'sales';

  if (isLoggedIn !== 'true' || !userId) {
    return null;
  }

  return { id: userId, name: userName, role: userRole };
}

export async function createLeadAction(formData: FormData) {
  try {
    const currentUser = await getCurrentUser();
    if (!currentUser?.id) {
      return { success: false, error: 'Unauthorized: Please log in first.' };
    }

    const fullname = (formData.get('fullname') as string)?.trim();
    const phone = (formData.get('phone') as string)?.trim();
    const nextFollowupDate = (formData.get('nextFollowupDate') as string)?.trim();

    if (!fullname || !phone || !nextFollowupDate) {
      return {
        success: false,
        error: 'Full Name, Phone, and Next Follow-up Date are required.',
      };
    }

    const now = new Date().toISOString();
    const priceMinRaw = formData.get('priceMin') as string;
    const priceMaxRaw = formData.get('priceMax') as string;

    // Check karein ke user admin hai ya nahi
    const isAdmin = currentUser.role.toLowerCase() === 'admin';

    await db.insert(leadcustomer).values({
      id: randomUUID(),
      fullname,
      phone,
      email: ((formData.get('email') as string) || '').trim() || null,
      country: ((formData.get('country') as string) || '').trim() || null,
      city: ((formData.get('city') as string) || '').trim() || null,
      address: ((formData.get('address') as string) || '').trim() || null,
      tags: ((formData.get('tags') as string) || '').trim() || null,

      project: ((formData.get('project') as string) || '').trim() || null,
      priceMin: priceMinRaw ? parseFloat(priceMinRaw) : null,
      priceMax: priceMaxRaw ? parseFloat(priceMaxRaw) : null,

      refname: ((formData.get('refname') as string) || '').trim() || null,
      refnumber: ((formData.get('refnumber') as string) || '').trim() || null,
      refemail: ((formData.get('refemail') as string) || '').trim() || null,
      refaddress: ((formData.get('refaddress') as string) || '').trim() || null,

      nextFollowupDate,
      status: 'new',

      createdby: currentUser.id,
      // Admin ho to blank (null), warna creator ko assign karein
      assignedTo: isAdmin ? null : currentUser.id,
      assignedBy: isAdmin ? null : currentUser.id,
      assignedAt: isAdmin ? null : now,
    });

    revalidatePath('/leads');
    revalidatePath('/dashboard');
    return { success: true };
  } catch (error: any) {
    if (error?.message?.includes('UNIQUE constraint failed: leadcustomer.phone')) {
      return { success: false, error: 'Yeh phone number pehle se system mein maujood hai.' };
    }
    console.error('CREATE LEAD ERROR:', error);
    return { success: false, error: 'Lead save karne mein masla aaya. Dobara koshish karein.' };
  }
}