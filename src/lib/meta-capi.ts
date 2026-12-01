import crypto from 'crypto';
import { db } from '@/db';
import { metaCapiLogs } from '@/db/schema';
import { eq } from 'drizzle-orm';
import { randomUUID } from 'crypto';

// Meta requirement: SHA-256 hash after trim & lowercase
function hashSHA256(value?: string | null): string | undefined {
  if (!value) return undefined;
  const normalized = value.trim().toLowerCase();
  if (!normalized) return undefined;
  return crypto.createHash('sha256').update(normalized).digest('hex');
}

// Phone number clean kar ke digits mein convert karein (e.g., +92 300-1234567 -> 923001234567)
function normalizePhone(phone?: string | null): string | undefined {
  if (!phone) return undefined;
  let digits = phone.replace(/\D/g, '');
  // Agar Pakistan number 03... se start ho to 92 lagayein
  if (digits.startsWith('03') && digits.length === 11) {
    digits = '92' + digits.slice(1);
  }
  return hashSHA256(digits);
}

interface SendMetaEventParams {
  customer: {
    id: string;
    fullname: string;
    email?: string | null;
    phone: string;
    city?: string | null;
    country?: string | null;
    marketingConsent?: boolean;
  };
  eventName: 'Lead' | 'QualifiedLead' | 'Schedule' | 'Purchase';
  stageKey: string; // e.g., 'created', 'Qualified', 'Visit Booked', 'Won'
  value?: number; // Purchase ('Won') ke liye deal amount (optional)
  currency?: string; // e.g., 'PKR' ya 'AED'
}

export async function sendMetaCapiEvent({
  customer,
  eventName,
  stageKey,
  value,
  currency = 'PKR',
}: SendMetaEventParams) {
  // 1. Permission / Consent check
  if (customer.marketingConsent === false) {
    return { skipped: true, reason: 'No marketing consent' };
  }

  // 2. Deterministic Event ID (Duplicate prevention ke liye)
  // Ek customer ke liye 'Won' ya 'Qualified' sirf ek dafa bheja jayega
  const eventId = `crm_${customer.id}_${stageKey.replace(/\s+/g, '_').toLowerCase()}`;

  // Check karein ke yeh event pehle se SENT ya PENDING to nahi
  const existing = await db
    .select()
    .from(metaCapiLogs)
    .where(eq(metaCapiLogs.eventId, eventId))
    .limit(1);

  if (existing.length > 0 && existing[0].status === 'SENT') {
    return { skipped: true, reason: 'Duplicate event already sent' };
  }

  // Name ko First Name aur Last Name mein split karein
  const nameParts = customer.fullname.trim().split(/\s+/);
  const firstName = nameParts[0];
  const lastName = nameParts.length > 1 ? nameParts.slice(1).join(' ') : undefined;

  // 3. Meta CAPI Payload tayyar karein
  const eventPayload: any = {
    data: [
      {
        event_name: eventName,
        event_time: Math.floor(Date.now() / 1000),
        event_id: eventId,
        action_source: 'system_generated', // CRM backend events ke liye recommended
        user_data: {
          em: customer.email ? [hashSHA256(customer.email)] : undefined,
          ph: customer.phone ? [normalizePhone(customer.phone)] : undefined,
          fn: firstName ? [hashSHA256(firstName)] : undefined,
          ln: lastName ? [hashSHA256(lastName)] : undefined,
          ct: customer.city ? [hashSHA256(customer.city)] : undefined,
          country: customer.country ? [hashSHA256(customer.country)] : undefined,
          external_id: [hashSHA256(customer.id)],
        },
        custom_data: {
          crm_stage: stageKey,
          ...(value !== undefined ? { value, currency } : {}),
        },
      },
    ],
  };

  // Testing ke waqt Test Event Code attach karein
  if (process.env.META_TEST_EVENT_CODE) {
    eventPayload.test_event_code = process.env.META_TEST_EVENT_CODE;
  }

  // 4. Pehle log table mein save karein (ya update karein agar retry ho raha hai)
  const logId = existing.length > 0 ? existing[0].id : randomUUID();
  if (existing.length === 0) {
    await db.insert(metaCapiLogs).values({
      id: logId,
      eventId,
      customerId: customer.id,
      eventName,
      payload: JSON.stringify(eventPayload),
      status: 'PENDING',
    });
  }

  // 5. Meta Graph API ko bhejein
  return await dispatchPayloadToMeta(logId, eventPayload);
}

// Alag dispatch function taake retry route bhi isay use kar sake
export async function dispatchPayloadToMeta(logId: string, payloadObj: any) {
  const pixelId = process.env.META_PIXEL_ID;
  const accessToken = process.env.META_CAPI_ACCESS_TOKEN;

  if (!pixelId || !accessToken) {
    await db
      .update(metaCapiLogs)
      .set({ status: 'FAILED', errorMessage: 'Missing META_PIXEL_ID or META_CAPI_ACCESS_TOKEN' })
      .where(eq(metaCapiLogs.id, logId));
    return { success: false, error: 'Missing Meta credentials' };
  }

  try {
    const res = await fetch(
      `https://graph.facebook.com/v21.0/${pixelId}/events?access_token=${accessToken}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payloadObj),
      }
    );

    const data = await res.json();

    if (!res.ok) {
      throw new Error(data?.error?.message || `Meta API HTTP ${res.status}`);
    }

    // Success mark karein
    await db
      .update(metaCapiLogs)
      .set({
        status: 'SENT',
        errorMessage: null,
        sentAt: new Date().toISOString(),
      })
      .where(eq(metaCapiLogs.id, logId));

    return { success: true, data };
  } catch (err: any) {
    // Fail hone par error log karein taake baad mein retry ho sake
    const currentLog = await db
      .select()
      .from(metaCapiLogs)
      .where(eq(metaCapiLogs.id, logId))
      .limit(1);

    const prevRetries = currentLog[0]?.retryCount || 0;

    await db
      .update(metaCapiLogs)
      .set({
        status: 'FAILED',
        retryCount: prevRetries + 1,
        errorMessage: err.message || 'Unknown network error',
      })
      .where(eq(metaCapiLogs.id, logId));

    return { success: false, error: err.message };
  }
}