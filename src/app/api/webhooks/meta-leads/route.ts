import { NextResponse } from 'next/server';
import { db } from '@/db'; // apna db import path check kar lein
import { leadcustomer } from '@/db/schema'; // apna schema import path check kar lein
import { eq } from 'drizzle-orm';

// 1. Meta Webhook Verification (GET)
export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const mode = searchParams.get('hub.mode');
  const token = searchParams.get('hub.verify_token');
  const challenge = searchParams.get('hub.challenge');

  if (mode === 'subscribe' && token === process.env.META_WEBHOOK_VERIFY_TOKEN) {
    return new NextResponse(challenge, { status: 200 });
  }

  return NextResponse.json({ error: 'Verification failed' }, { status: 403 });
}

// Helper: Meta field_data array se value nikalna
function extractField(fieldData: Array<{ name: string; values: string[] }>, keys: string[]): string {
  for (const key of keys) {
    const found = fieldData.find((f) => f.name.toLowerCase() === key.toLowerCase());
    if (found?.values?.[0]) {
      return found.values[0].trim();
    }
  }
  return '';
}

// 2. Incoming Lead Event Handler (POST)
export async function POST(req: Request) {
  try {
    const body = await req.json();

    if (body.object !== 'page') {
      return NextResponse.json({ received: true });
    }

    const pageAccessToken = process.env.META_PAGE_ACCESS_TOKEN || process.env.META_CAPI_ACCESS_TOKEN;

    for (const entry of body.entry || []) {
      for (const change of entry.changes || []) {
        if (change.field !== 'leadgen') continue;

        const leadgenId = change.value?.leadgen_id;
        if (!leadgenId || !pageAccessToken) continue;

        // Meta Graph API se lead ki complete details fetch karein
        const leadRes = await fetch(
          `https://graph.facebook.com/v21.0/${leadgenId}?access_token=${pageAccessToken}`
        );
        const leadData = await leadRes.json();

        if (!leadRes.ok || !leadData.field_data) {
          console.error('Meta Lead fetch error:', leadData);
          continue;
        }

        const fieldData = leadData.field_data;
        const fullname =
          extractField(fieldData, ['full_name', 'name']) ||
          [extractField(fieldData, ['first_name']), extractField(fieldData, ['last_name'])]
            .filter(Boolean)
            .join(' ') ||
          'Meta Lead';

        const phone = extractField(fieldData, ['phone_number', 'phone']);
        const email = extractField(fieldData, ['email']);
        const city = extractField(fieldData, ['city']) || 'Lahore';

        if (!phone) {
          console.warn('Meta lead skipped: missing phone number', leadgenId);
          continue;
        }

        // Duplicate phone check taake bar-bar insert na ho
        const existing = await db
          .select()
          .from(leadcustomer)
          .where(eq(leadcustomer.phone, phone))
          .limit(1);

        if (existing.length > 0) {
          console.log('Meta lead already exists for phone:', phone);
          continue;
        }

        // CRM leadcustomer table mein insert karein
        await db.insert(leadcustomer).values({
          id: `${Date.now()}${Math.floor(Math.random() * 100)}`,
          fullname,
          email: email || null,
          phone,
          country: 'Pakistan',
          city,
          address: '',
          tags: 'Meta Lead Ad',
          refname: '',
          refnumber: '',
          refemail: '',
          refaddress: '',
          nextFollowupDate: new Date().toISOString().split('T')[0],
          createdby: 'meta-webhook',
          status: 'new',
          createdAt: new Date().toISOString(),
        });
      }
    }

    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error('Meta Webhook POST error:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}