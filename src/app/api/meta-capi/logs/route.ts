import { NextResponse } from 'next/server';
import { db } from '@/db'; // apna db path check kar lein
import { metaCapiLogs } from '@/db/schema'; // apna schema path check kar lein
import { desc } from 'drizzle-orm';

export async function GET() {
  try {
    const logs = await db
      .select()
      .from(metaCapiLogs)
      .orderBy(desc(metaCapiLogs.createdAt));

    const summary = {
      total: logs.length,
      sent: logs.filter((l) => l.status === 'SENT').length,
      failed: logs.filter((l) => l.status === 'FAILED').length,
      pending: logs.filter((l) => l.status === 'PENDING').length,
    };

    return NextResponse.json({ success: true, data: logs, summary });
  } catch (error: any) {
    console.error('Error fetching Meta CAPI logs:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Failed to fetch Meta CAPI logs' },
      { status: 500 }
    );
  }
}