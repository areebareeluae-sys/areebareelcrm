import { NextResponse } from "next/server";
import { db } from "@/db";
import { crminvoice, customer, property } from "@/db/schema";
import { sql } from "drizzle-orm";

interface CurrencyEarnings {
  advanceReceived: number;
  received: number;
  pendingPayments: number;
}

interface InvoiceTotals {
  companyCommission: number;
  agentCommission: number;
  govtTax: number;
  discount: number;
  totalAmount: number;
  count: number;
}

function detectCurrency(country?: string | null): "PKR" | "AED" {
  const rawCountry = String(country || "").trim().toLowerCase();
  return rawCountry === "uae" ||
    rawCountry === "dubai" ||
    rawCountry === "united arab emirates" ||
    rawCountry === "ae"
    ? "AED"
    : "PKR";
}

function parseAmount(val: unknown): number {
  if (val === null || val === undefined) return 0;
  const cleaned = String(val).replace(/,/g, "").trim();
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : 0;
}

export async function GET() {
  try {
    // 1. Total Customers & Properties Count
    const [totalCustomersResult] = await db
      .select({ count: sql<number>`count(*)` })
      .from(customer);
    const totalCustomers = Number(totalCustomersResult?.count) || 0;

    const [totalPropertiesResult] = await db
      .select({ count: sql<number>`count(*)` })
      .from(property);
    const totalProperties = Number(totalPropertiesResult?.count) || 0;

    // 2. Property Status Counts
    const propertyStatusRows = await db
      .select({
        status: property.status,
        count: sql<number>`count(*)`,
      })
      .from(property)
      .groupBy(property.status);

    const propertyStatus: Record<string, number> = {};
    propertyStatusRows.forEach((row) => {
      propertyStatus[row.status || "Unknown"] = Number(row.count) || 0;
    });

    // 3. Properties
    const allProperties = await db
      .select({
        id: property.id,
        country: property.country,
        status: property.status,
        salescustomerid: property.salescustomerid,
        buyercustomerid: property.buyercustomerid,
        advance: property.advance,
        closedprice: property.closedprice,
        fullpaymentdate: property.fullpaymentdate,
        createdAt: property.createdAt,
      })
      .from(property);

    // 4. CRM Invoices
    const allInvoices = await db
      .select({
        propertyid: crminvoice.propertyid,
        status: crminvoice.status,
        companycommission: crminvoice.companycommission,
        agentcommission: crminvoice.agentcommission,
        govttax: crminvoice.govttax,
        discount: crminvoice.discount,
        totalammount: crminvoice.totalammount,
      })
      .from(crminvoice);

    const propertyCurrencyMap = new Map<string, "PKR" | "AED">();
    const propertyClosedPriceMap = new Map<string, number>();
    const propertyAdvanceMap = new Map<string, number>();
    const sellersSet = new Set<string>();
    const buyersSet = new Set<string>();

    const invoicesByProperty = new Map<
      string,
      Array<{
        statusLower: string;
        companyCommission: number;
        agentCommission: number;
        govtTax: number;
        discount: number;
        totalAmount: number;
      }>
    >();

    for (const inv of allInvoices) {
      const propId = String(inv.propertyid);
      const list = invoicesByProperty.get(propId) || [];
      list.push({
        statusLower: String(inv.status || "").trim().toLowerCase(),
        companyCommission: parseAmount(inv.companycommission),
        agentCommission: parseAmount(inv.agentcommission),
        govtTax: parseAmount(inv.govttax),
        discount: parseAmount(inv.discount),
        totalAmount: parseAmount(inv.totalammount),
      });
      invoicesByProperty.set(propId, list);
    }

    const earnings: { PKR: CurrencyEarnings; AED: CurrencyEarnings } = {
      PKR: { advanceReceived: 0, received: 0, pendingPayments: 0 },
      AED: { advanceReceived: 0, received: 0, pendingPayments: 0 },
    };

    const months = [
      "Jan", "Feb", "Mar", "Apr", "May", "Jun",
      "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
    ];

    const monthlySales: {
      PKR: Record<string, number>;
      AED: Record<string, number>;
    } = {
      PKR: Object.fromEntries(months.map((m) => [m, 0])),
      AED: Object.fromEntries(months.map((m) => [m, 0])),
    };

    for (const row of allProperties) {
      const propId = String(row.id);
      const curr = detectCurrency(row.country);
      propertyCurrencyMap.set(propId, curr);

      if (row.salescustomerid) sellersSet.add(String(row.salescustomerid));
      if (row.buyercustomerid) buyersSet.add(String(row.buyercustomerid));

      const adv = parseAmount(row.advance);
      const closedPrice = parseAmount(row.closedprice);
      propertyClosedPriceMap.set(propId, closedPrice);
      propertyAdvanceMap.set(propId, adv);

      earnings[curr].advanceReceived += adv;

      const propInvoices = invoicesByProperty.get(propId) || [];
      if (propInvoices.length === 0) {
        if (closedPrice > adv) {
          earnings[curr].pendingPayments += closedPrice - adv;
        }
      }

      if (row.createdAt) {
        const parsedDate = new Date(String(row.createdAt));
        if (!Number.isNaN(parsedDate.getTime())) {
          const monthLabel = months[parsedDate.getUTCMonth()];
          if (monthLabel) {
            monthlySales[curr][monthLabel] += closedPrice;
          }
        }
      }
    }

    const emptyInvoiceTotals = (): InvoiceTotals => ({
      companyCommission: 0,
      agentCommission: 0,
      govtTax: 0,
      discount: 0,
      totalAmount: 0,
      count: 0,
    });

    const invoiceTotals: { PKR: InvoiceTotals; AED: InvoiceTotals } = {
      PKR: emptyInvoiceTotals(),
      AED: emptyInvoiceTotals(),
    };

    const advanceDeductedProperties = new Set<string>();

    for (const inv of allInvoices) {
      const propId = String(inv.propertyid);
      const curr = propertyCurrencyMap.get(propId) || "PKR";
      const closedPrice = propertyClosedPriceMap.get(propId) ?? 0;

      const advanceToDeduct = advanceDeductedProperties.has(propId)
        ? 0
        : (propertyAdvanceMap.get(propId) ?? 0);
      advanceDeductedProperties.add(propId);

      const companyCommission = parseAmount(inv.companycommission);
      const agentCommission = parseAmount(inv.agentcommission);
      const govtTax = parseAmount(inv.govttax);
      const discount = parseAmount(inv.discount);
      const allCharges = companyCommission + agentCommission + govtTax - discount;
      const invoiceNetAfterAdvance = Math.max(
        0,
        closedPrice + allCharges - advanceToDeduct
      );
      const statusLower = String(inv.status || "").trim().toLowerCase();

      invoiceTotals[curr].companyCommission += companyCommission;
      invoiceTotals[curr].agentCommission += agentCommission;
      invoiceTotals[curr].govtTax += govtTax;
      invoiceTotals[curr].discount += discount;
      invoiceTotals[curr].totalAmount += invoiceNetAfterAdvance;
      invoiceTotals[curr].count += 1;

      if (statusLower === "paid") {
        earnings[curr].received += invoiceNetAfterAdvance;
      } else {
        earnings[curr].pendingPayments += invoiceNetAfterAdvance;
      }
    }

    return NextResponse.json({
      success: true,
      data: {
        customersCount: totalCustomers,
        propertiesCount: totalProperties,
        propertyStatus,
        marketRole: {
          totalSellers: sellersSet.size,
          totalBuyers: buyersSet.size,
        },
        earnings,
        invoiceTotals,
        monthlySales,
      },
    });
  } catch (error) {
    console.error("Dashboard API Error:", error);
    return NextResponse.json(
      { success: false, error: "Failed to fetch dashboard data" },
      { status: 500 }
    );
  }
}