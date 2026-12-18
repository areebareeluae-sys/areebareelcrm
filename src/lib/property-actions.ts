'use server';

import { eq } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { db } from '@/db';
import { property } from '@/db/schema';

async function generateNumericPropertyId(): Promise<string> {
  let candidate = String(Date.now());

  for (let i = 0; i < 10; i++) {
    const [exists] = await db
      .select({ id: property.id })
      .from(property)
      .where(eq(property.id, candidate))
      .limit(1);

    if (!exists) return candidate;
    candidate = String(Number(candidate) + 1);
  }

  return `${Date.now()}${Math.floor(Math.random() * 90 + 10)}`;
}

export async function duplicateProperty(propertyId: string) {
  try {
    if (!propertyId) {
      return { success: false, error: 'Property ID required hai.' };
    }

    const [existing] = await db
      .select()
      .from(property)
      .where(eq(property.id, propertyId))
      .limit(1);

    if (!existing) {
      return { success: false, error: 'Property nahi mili.' };
    }

    // Sirf Active property duplicate ho sakti hai
    if (String(existing.status || '').trim().toLowerCase() !== 'active') {
      return {
        success: false,
        error: `Sirf Active property duplicate ho sakti hai (current status: ${existing.status}).`,
      };
    }

    const newId = await generateNumericPropertyId();
    const nowIso = new Date().toISOString();

    await db.insert(property).values({
      refname: existing.refname,
      refnumber: existing.refnumber,
      refemail: existing.refemail,
      refaddress: existing.refaddress,
      id: newId,
      title: `${existing.title}`,
      category: existing.category,
      description: existing.description,
      maxprice: existing.maxprice,
      minprice: existing.minprice,
      address: existing.address,
      city: existing.city,
      country: existing.country,
      type: existing.type,
      bathrooms: existing.bathrooms,
      bedrooms: existing.bedrooms,
      area: existing.area,
      Garages: existing.Garages,
      images: existing.images,
      Purchaseorderid: '',
      tags: existing.tags,
      salescustomerid: existing.salescustomerid,
      buyercustomerid: '',
      advance: '0',
      fullpaymentdate: '',
      createdby: existing.createdby,
      closedby: '',
      closedprice: '0',
      closeddate: '',
      createdAt: nowIso,
      status: 'Active',
    });

    revalidatePath('/property');
    revalidatePath('/properties');

    return { success: true, newId };
  } catch (error) {
    console.error('Duplicate Property Error:', error);
    return { success: false, error: 'cannot duplicate property' };
  }
}