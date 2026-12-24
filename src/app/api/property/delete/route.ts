import { NextRequest, NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { db } from '@/db';
import { crminvoice, property } from '@/db/schema';

export async function DELETE(req: NextRequest) {
  try {
    const body = await req.json();
    const id = String(body?.id || '').trim();

    if (!id) {
      return NextResponse.json(
        { success: false, message: 'Invoice ID zaroori hai.' },
        { status: 400 }
      );
    }

    const result = await db.transaction(async (tx) => {
      const [existingInvoice] = await tx
        .select({
          id: crminvoice.id,
          propertyid: crminvoice.propertyid,
        })
        .from(crminvoice)
        .where(eq(crminvoice.id, id))
        .limit(1);

      if (!existingInvoice) {
        return null;
      }

      const targetPropertyId = String(
        body?.propertyId || existingInvoice.propertyid || ''
      ).trim();

      await tx.delete(crminvoice).where(eq(crminvoice.id, id));

      if (targetPropertyId) {
        await tx
          .update(property)
          .set({
            Purchaseorderid: '',
            buyercustomerid: '',
            advance: '0',
            fullpaymentdate: '',
            closedby: '',
            closedprice: '0',
            closeddate: '',
            status: 'Active',
          })
          .where(eq(property.id, targetPropertyId));
      }

      return {
        deletedInvoiceId: existingInvoice.id,
        resetPropertyId: targetPropertyId,
      };
    });

    if (!result) {
      return NextResponse.json(
        { success: false, message: 'Invoice nahi mili.' },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      ...result,
    });
  } catch (error) {
    console.error('Delete invoice error:', error);
    return NextResponse.json(
      { success: false, message: 'Invoice delete karne mein error aaya.' },
      { status: 500 }
    );
  }
}