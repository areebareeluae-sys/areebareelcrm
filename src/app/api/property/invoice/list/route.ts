import { NextResponse } from 'next/server';
import { db } from '@/db';
import { property, customer, crminvoice, users } from '@/db/schema';
import { eq, like, and, SQL, desc, inArray } from 'drizzle-orm';

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const invoiceIdSearch = searchParams.get('invoiceId') || '';
    const propertyIdSearch = searchParams.get('propertyId') || '';
    const statusSearch = searchParams.get('status') || '';
    const page = Math.max(1, Number(searchParams.get('page') || '1'));
    const limit = 20;
    const offset = (page - 1) * limit;

    const conditions: SQL[] = [];
    if (invoiceIdSearch) {
      conditions.push(like(crminvoice.id, `%${invoiceIdSearch}%`));
    }
    if (propertyIdSearch) {
      conditions.push(like(crminvoice.propertyid, `%${propertyIdSearch}%`));
    }
    if (statusSearch) {
      conditions.push(eq(crminvoice.status, statusSearch));
    }

    const invoicesList = await db
      .select()
      .from(crminvoice)
      .where(conditions.length > 0 ? and(...conditions) : undefined)
      .orderBy(desc(crminvoice.createdAt))
      .limit(limit)
      .offset(offset);

    if (invoicesList.length === 0) {
      return NextResponse.json({ success: true, invoices: [] });
    }

    const propertyIds = Array.from(
      new Set(invoicesList.map((i) => i.propertyid).filter(Boolean))
    );
    const agentIds = Array.from(
      new Set(invoicesList.map((i) => i.agentid).filter((v): v is string => Boolean(v)))
    );

    const propsList = propertyIds.length
      ? await db.select().from(property).where(inArray(property.id, propertyIds))
      : [];
    const propMap = new Map(propsList.map((p) => [String(p.id), p]));

    const customerIds = Array.from(
      new Set(
        propsList
          .flatMap((p) => [p.salescustomerid, p.buyercustomerid])
          .filter((v): v is string => Boolean(v))
      )
    );

    const customersList = customerIds.length
      ? await db.select().from(customer).where(inArray(customer.id, customerIds))
      : [];
    const customerMap = new Map(customersList.map((c) => [String(c.id), c]));

    const agentsList = agentIds.length
      ? await db
          .select({
            id: users.id,
            name: users.name,
            role: users.role,
          })
          .from(users)
          .where(inArray(users.id, agentIds))
      : [];
    const agentMap = new Map(agentsList.map((u) => [String(u.id), u]));

    const detailedInvoices = invoicesList.map((inv) => {
      const prop = propMap.get(String(inv.propertyid)) || null;
      const seller = prop?.salescustomerid
        ? customerMap.get(String(prop.salescustomerid)) || null
        : null;
      const buyer = prop?.buyercustomerid
        ? customerMap.get(String(prop.buyercustomerid)) || null
        : null;
      const salesPerson = inv.agentid
        ? agentMap.get(String(inv.agentid)) || null
        : null;

      return {
        ...inv,
        property: prop,
        buyer,
        seller,
        salesPerson,
        salesPersonName: salesPerson?.name || inv.agentid || 'N/A',
        agentCommissionAmount: Number(inv.agentcommission) || 0,
      };
    });

    return NextResponse.json({ success: true, invoices: detailedInvoices });
  } catch (error) {
    console.error('Invoices List GET Error:', error);
    return NextResponse.json({ success: false, message: 'Internal Server Error' }, { status: 500 });
  }
}

// PUT: Update Invoice Status to Paid & Property to Sold
export async function PUT(req: Request) {
  try {
    const body = await req.json();
    const { id } = body;

    if (!id) {
      return NextResponse.json({ success: false, message: 'Invoice ID is required' }, { status: 400 });
    }

    const existingInvoices = await db
      .select({ id: crminvoice.id, propertyid: crminvoice.propertyid })
      .from(crminvoice)
      .where(eq(crminvoice.id, id))
      .limit(1);
    const existingInvoice = existingInvoices[0];

    if (!existingInvoice) {
      return NextResponse.json({ success: false, message: 'Invoice not found' }, { status: 404 });
    }

    await db
      .update(crminvoice)
      .set({ status: 'Paid' })
      .where(eq(crminvoice.id, id));

    if (existingInvoice.propertyid) {
      await db
        .update(property)
        .set({ status: 'Sold' })
        .where(eq(property.id, existingInvoice.propertyid));
    }

    return NextResponse.json({
      success: true,
      message: 'Invoice marked as Paid and property marked as Sold successfully!',
    });
  } catch (error: any) {
    console.error('Invoice PUT Error:', error);
    return NextResponse.json(
      { success: false, message: error.message || 'Internal Server Error' },
      { status: 500 }
    );
  }
}