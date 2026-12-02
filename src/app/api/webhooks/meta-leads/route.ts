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
function extractField(
  fieldData: Array<{ name: string; values: string[] }>,
  keys: string[]
): string {
  for (const key of keys) {
    const found = fieldData.find((f) => f.name.toLowerCase() === key.toLowerCase());
    if (found?.values?.[0]) {
      return found.values[0].trim();
    }
  }
  return '';
}

// Helper: Field ke technical naam ko saaf label banana (e.g. "preferred_property_choice" -> "Preferred Property Choice")
function formatFieldLabel(rawName: string): string {
  return rawName
    .replace(/[?_]+/g, ' ')
    .trim()
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

// 2. Incoming Lead Event Handler (POST)
export async function POST(req: Request) {
  try {
    const body = await req.json();

    if (body.object !== 'page') {
      return NextResponse.json({ received: true });
    }

    const pageAccessToken =
      process.env.META_PAGE_ACCESS_TOKEN || process.env.META_CAPI_ACCESS_TOKEN;

    for (const entry of body.entry || []) {
      for (const change of entry.changes || []) {
        if (change.field !== 'leadgen') continue;

        const leadgenId = String(change.value?.leadgen_id || '').trim();
        if (!leadgenId || !pageAccessToken) continue;

        let fieldData: Array<{ name: string; values: string[] }> = [];
        let campaignInfo: string[] = [];

        // Meta Graph API se lead ki complete details + campaign/ad info fetch karein
        try {
          const leadRes = await fetch(
            `https://graph.facebook.com/v21.0/${leadgenId}?fields=field_data,ad_name,adset_name,campaign_name,form_id&access_token=${pageAccessToken}`
          );
          const leadData = await leadRes.json();

          if (leadRes.ok) {
            if (Array.isArray(leadData.field_data)) {
              fieldData = leadData.field_data;
            }
            if (leadData.campaign_name) campaignInfo.push(`Campaign: ${leadData.campaign_name}`);
            if (leadData.adset_name) campaignInfo.push(`AdSet: ${leadData.adset_name}`);
            if (leadData.ad_name) campaignInfo.push(`Ad: ${leadData.ad_name}`);
          } else {
            console.error('Meta Lead fetch error (saving fallback lead):', leadData);
          }
        } catch (fetchErr) {
          console.error('Meta Lead fetch network error (saving fallback lead):', fetchErr);
        }

        // Standard fields extract karein
        const fullname =
          extractField(fieldData, ['full_name', 'name']) ||
          [extractField(fieldData, ['first_name']), extractField(fieldData, ['last_name'])]
            .filter(Boolean)
            .join(' ') ||
          'Meta Lead';

        const extractedPhone =
          extractField(fieldData, [
            'whatsapp_number',
            'phone_number',
            'phone',
            'whatsapp',
            'mobile',
          ]) ||
          fieldData.find(
            (f: { name: string; values?: string[] }) =>
              /phone|whatsapp|mobile/i.test(f.name) && f.values?.[0]
          )?.values?.[0]?.trim() ||
          '';

        const phone = extractedPhone || `NA-${leadgenId}`;
        const email = extractField(fieldData, ['email']) || null;
        const city = extractField(fieldData, ['city']) || 'Lahore';

        // Jo standard fields upar handle ho chuki hain unhein chhor kar baqi SAARI fields dynamically capture karein
        const standardKeys = new Set([
          'full_name',
          'name',
          'first_name',
          'last_name',
          'whatsapp_number',
          'phone_number',
          'phone',
          'whatsapp',
          'mobile',
          'email',
          'city',
        ]);

        const dynamicPairs: string[] = [];

        for (const item of fieldData) {
          const key = item.name?.toLowerCase().trim();
          const val = Array.isArray(item.values)
            ? item.values.filter(Boolean).join(', ').trim()
            : '';

          if (!key || !val) continue;
          if (standardKeys.has(key) || /phone|whatsapp|mobile/i.test(key)) continue;

          const label = formatFieldLabel(item.name);
          dynamicPairs.push(`${label}: ${val}`);
        }

        // Tags mein "Meta Lead Ad" + campaign/ad naam + har product/extra field shamil karein
        const tagsList = [
          'Meta Lead Ad',
          ...campaignInfo,
          ...dynamicPairs,
        ];
        const tags = tagsList.join(', ');

        // Address mein poori details save karein taake koi bhi data zaya na ho
        const extraDetails = [
          !extractedPhone ? 'Phone missing in form' : '',
          ...campaignInfo,
          ...dynamicPairs,
        ]
          .filter(Boolean)
          .join(' | ');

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
          email,
          phone,
          country: 'Pakistan',
          city,
          address: extraDetails,
          tags,
          refname: 'Meta Lead Ad',
          refnumber: '',
          refemail: '',
          refaddress: '',
          nextFollowupDate: new Date().toISOString().split('T')[0],
          createdby: 'meta-webhook',
          status: 'new',
          createdAt: new Date().toISOString(),
        });

        console.log('Meta lead saved successfully:', { fullname, phone, email, city, tags });
      }
    }

    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error('Meta Webhook POST error:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}