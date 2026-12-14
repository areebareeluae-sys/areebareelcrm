import { NextResponse } from 'next/server';
import { db } from '@/db';
import { activityLogs, users } from '@/db/schema';
import { eq } from 'drizzle-orm';
import { getClientIpFromRequest } from '@/lib/getClientIp';

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { userId, ipAddress, operation, method, tableName, path, createdAt } = body;

    if (!operation || !method || !tableName || !path) {
      return NextResponse.json(
        { success: false, message: 'Invalid activity log payload' },
        { status: 400 }
      );
    }

    let userName = 'System / Guest';
    if (userId) {
      const [foundUser] = await db
        .select({ name: users.name })
        .from(users)
        .where(eq(users.id, String(userId)))
        .limit(1);

      userName = foundUser?.name || String(userId);
    }

    const resolvedIp =
      (ipAddress && String(ipAddress).trim()) || getClientIpFromRequest(req);

    const timestamp = createdAt || new Date().toISOString();
    const readableTime = new Date(timestamp).toLocaleString();
    const description = `${userName} (${resolvedIp}) performed ${operation} (${method}) on "${tableName}" via ${path} at ${readableTime}`;

    await db.insert(activityLogs).values({
      id: `act_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      userId: userId ? String(userId) : null,
      userName,
      operation: String(operation),
      method: String(method),
      tableName: String(tableName),
      path: String(path),
      ipAddress: resolvedIp,
      description,
      createdAt: timestamp,
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Internal Activity Log POST Error:', error);
    return NextResponse.json(
      { success: false, message: 'Failed to save activity log' },
      { status: 500 }
    );
  }
}