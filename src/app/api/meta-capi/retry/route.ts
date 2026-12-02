import { NextResponse } from 'next/server';
import { db } from '@/db';
import { metaCapiLogs } from '@/db/schema';
import { and, eq, lt } from 'drizzle-orm';
import { dispatchPayloadToMeta } from '@/lib/meta-capi';

export async function POST(req: Request) {
  try {
    // 1. Check karein ke kisi specific logId ke liye request aayi hai ya sab failed ke liye
    let targetLogId: string | undefined;
    try {
      const body = await req.json();
      targetLogId = body?.logId;
    } catch {
      // Agar body empty ho (e.g. "Retry Failed" button), to koi masla nahi
    }

    // 2. Query: agar targetLogId hai to sirf wahi failed log lein, warna sab failed logs (< 5 retries)
    const failedLogs = targetLogId
      ? await db
          .select()
          .from(metaCapiLogs)
          .where(and(eq(metaCapiLogs.id, targetLogId), eq(metaCapiLogs.status, 'FAILED')))
      : await db
          .select()
          .from(metaCapiLogs)
          .where(and(eq(metaCapiLogs.status, 'FAILED'), lt(metaCapiLogs.retryCount, 5)));

    let retried = 0;
    for (const log of failedLogs) {
      const payload = JSON.parse(log.payload);
      // Event time current kar dein agar purana ho gaya ho (Meta 7 days purana event reject karta hai)
      payload.data[0].event_time = Math.floor(Date.now() / 1000);
      await dispatchPayloadToMeta(log.id, payload);
      retried++;
    }

    return NextResponse.json({ success: true, retriedCount: retried });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}