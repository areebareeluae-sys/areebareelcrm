import { NextResponse } from 'next/server';
import { db } from '@/db';
import { leadcustomer, notifications, users } from '@/db/schema';
import { and, asc, desc, eq, isNotNull, ne } from 'drizzle-orm';
import { getOverallMetaAutoAssignStatus } from '@/app/api/facebookAutoAssignSettings';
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

// Helper: Field ke technical naam ko saaf label banana
function formatFieldLabel(rawName: string): string {
  return rawName
    .replace(/[?_]+/g, ' ')
    .trim()
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

// Helper: Sales person ko WhatsApp notification bhejna
async function sendWhatsAppLeadNotification({
  salesPhone,
  salesName,
  customerName,
  customerPhone,
  city,
  projectInfo,
}: {
  salesPhone?: string | null;
  salesName: string;
  customerName: string;
  customerPhone: string;
  city?: string | null;
  projectInfo?: string | null;
}) {
  if (!salesPhone) return;

  let formattedPhone = salesPhone.replace(/[^\d]/g, '');
  if (formattedPhone.startsWith('0')) {
    formattedPhone = '92' + formattedPhone.slice(1);
  }

  const messageText =
    `Assalam-o-Alaikum ${salesName},\n` +
    `new lead Assign from Fackbook:\n` +
    `• Name: ${customerName}\n` +
    `• Phone: ${customerPhone}\n` +
    `• City: ${city || 'N/A'}\n` +
    `• Details: ${projectInfo || 'Meta Lead Ad'}\n` +
    `Kindly follow up at the earliest.`;

  try {
    if (process.env.WHATSAPP_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID) {
      await fetch(
        `https://graph.facebook.com/v21.0/${process.env.WHATSAPP_PHONE_NUMBER_ID}/messages`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${process.env.WHATSAPP_TOKEN}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            messaging_product: 'whatsapp',
            to: formattedPhone,
            type: 'text',
            text: { body: messageText },
          }),
        }
      );
      return;
    }

    if (process.env.WHATSAPP_WEBHOOK_URL) {
      await fetch(process.env.WHATSAPP_WEBHOOK_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          to: formattedPhone,
          message: messageText,
        }),
      });
    }
  } catch (err) {
    console.error('WhatsApp notification error:', err);
  }
}

// Helper: Sirf assigned sales user ke liye in-app notification save karna
async function createAssignedLeadNotification({
  userId,
  customerId,
  customerName,
  customerPhone,
  city,
  assignedAt,
}: {
  userId: string;
  customerId: string;
  customerName: string;
  customerPhone: string;
  city?: string | null;
  assignedAt: string;
}) {
  try {
    await db
      .insert(notifications)
      .values({
        id: `notif_${crypto.randomUUID()}`,
        userId,
        customerId,
        type: 'NEW_LEAD',
        title: 'From Meta Lead Ad',
        message: `New Lead Assigned: ${customerName} (${customerPhone})${city ? ` • ${city}` : ''}.`,
        dedupeKey: `NEW_LEAD:${customerId}:${userId}:${assignedAt}`,
        isRead: 0,
        createdAt: assignedAt,
      })
      .onConflictDoNothing();
  } catch (err) {
    console.error('In-app lead notification error:', err);
  }
}

// Helper: Rotation ke mutabiq agla active sales person pick karna
async function pickNextSalesUser() {
  // Agar overall OFF hai to auto-assignment function yahin stop ho jayega
  const isOverallOn = await getOverallMetaAutoAssignStatus();
  if (!isOverallOn) {
    return null;
  }

  const activeSales = await db
    .select({
      id: users.id,
      name: users.name,
      phone: users.phone,
      metaleadsdistributon: users.metaleadsdistributon,
    })
    .from(users)
    .where(and(eq(users.role, 'sales'), eq(users.status, 'Active')))
    .orderBy(asc(users.id));

  const eligibleSales = activeSales.filter((s) => {
    if (typeof s.metaleadsdistributon === 'boolean') return s.metaleadsdistributon;
    return Number(s.metaleadsdistributon) === 1;
  });

  if (!eligibleSales.length) return null;

  const [lastAssignedLead] = await db
    .select({ assignedTo: leadcustomer.assignedTo })
    .from(leadcustomer)
    .where(
      and(isNotNull(leadcustomer.assignedTo), ne(leadcustomer.assignedTo, ''))
    )
    .orderBy(desc(leadcustomer.assignedAt))
    .limit(1);

  const lastIndex = lastAssignedLead?.assignedTo
    ? eligibleSales.findIndex((s) => s.id === lastAssignedLead.assignedTo)
    : -1;

  return eligibleSales[
    lastIndex === -1 ? 0 : (lastIndex + 1) % eligibleSales.length
  ];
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

        const tagsList = ['Meta Lead Ad', ...campaignInfo, ...dynamicPairs];
        const tags = tagsList.join(', ');

        const extraDetails = [
          !extractedPhone ? 'Phone missing in form' : '',
          ...campaignInfo,
          ...dynamicPairs,
        ]
          .filter(Boolean)
          .join(' | ');

        // Duplicate phone check
        const existing = await db
          .select()
          .from(leadcustomer)
          .where(eq(leadcustomer.phone, phone))
          .limit(1);

        if (existing.length > 0) {
          console.log('Meta lead already exists for phone:', phone);
          continue;
        }

        // Rotation ke mutabiq agla sales user pick karein
        const nextSales = await pickNextSalesUser();
        const nowIso = new Date().toISOString();
        const newLeadId = `${Date.now()}${Math.floor(Math.random() * 100)}`;

        await db.insert(leadcustomer).values({
          id: newLeadId,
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
          nextFollowupDate: nowIso.split('T')[0],
          createdby: 'meta-webhook',
          status: 'new',
          createdAt: nowIso,
          assignedTo: nextSales ? nextSales.id : null,
          assignedBy: nextSales ? 'Meta Auto Rotation' : null,
          assignedAt: nextSales ? nowIso : null,
        });

        // Sirf assigned sales person ko in-app + WhatsApp notification bhejein
        if (nextSales) {
          await createAssignedLeadNotification({
            userId: nextSales.id,
            customerId: newLeadId,
            customerName: fullname,
            customerPhone: phone,
            city,
            assignedAt: nowIso,
          });

          await sendWhatsAppLeadNotification({
            salesPhone: nextSales.phone,
            salesName: nextSales.name,
            customerName: fullname,
            customerPhone: phone,
            city,
            projectInfo: tags,
          });
        }

        console.log('Meta lead saved & assigned:', {
          fullname,
          phone,
          assignedTo: nextSales?.name || 'Unassigned',
        });
      }
    }

    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error('Meta Webhook POST error:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}