import { NextResponse } from "next/server";
import { db } from "@/db";
import { customer, property } from "@/db/schema";
import { sql } from "drizzle-orm";

interface CurrencyEarnings {
  advanceReceived: number;
  received: number;
  pendingPayments: number;
}

export async function GET() {
  try {
    // 1. Total Customers & Properties Count
    const totalCustomersResult = await db
      .select({ count: sql<number>`count(*)` })
      .from(customer);
    const totalCustomers = Number(totalCustomersResult[0]?.count) || 0;

    const totalPropertiesResult = await db
      .select({ count: sql<number>`count(*)` })
      .from(property);
    const totalProperties = Number(totalPropertiesResult[0]?.count) || 0;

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

    // 3. Buyer vs Seller Count + Financial & Monthly Aggregation (PKR & AED Separate)
    const allProperties = await db.select().from(property);

    const sellersSet = new Set<string>();
    const buyersSet = new Set<string>();

    const earnings: { PKR: CurrencyEarnings; AED: CurrencyEarnings } = {
      PKR: { advanceReceived: 0, received: 0, pendingPayments: 0 },
      AED: { advanceReceived: 0, received: 0, pendingPayments: 0 },
    };

    const monthsMap: Record<string, string> = {
      "01": "Jan",
      "02": "Feb",
      "03": "Mar",
      "04": "Apr",
      "05": "May",
      "06": "Jun",
      "07": "Jul",
      "08": "Aug",
      "09": "Sep",
      "10": "Oct",
      "11": "Nov",
      "12": "Dec",
    };

    const monthlySales: {
      PKR: Record<string, number>;
      AED: Record<string, number>;
    } = {
      PKR: { Jan: 0, Feb: 0, Mar: 0, Apr: 0, May: 0, Jun: 0, Jul: 0, Aug: 0, Sep: 0, Oct: 0, Nov: 0, Dec: 0 },
      AED: { Jan: 0, Feb: 0, Mar: 0, Apr: 0, May: 0, Jun: 0, Jul: 0, Aug: 0, Sep: 0, Oct: 0, Nov: 0, Dec: 0 },
    };

    allProperties.forEach((row: any) => {
      if (row.salescustomerid) sellersSet.add(String(row.salescustomerid));
      if (row.buyercustomerid) buyersSet.add(String(row.buyercustomerid));

      // Currency detect karein: 'currency' column ya 'country' ('UAE'/'Dubai' => AED, warna PKR)
      const rawCurrency = String(row.currency || "").trim().toUpperCase();
      const rawCountry = String(row.country || "").trim().toLowerCase();
      const curr: "PKR" | "AED" =
        rawCurrency === "AED" ||
        rawCountry === "uae" ||
        rawCountry === "dubai" ||
        rawCountry === "united arab emirates"
          ? "AED"
          : "PKR";

      const adv = Number(row.advance) || 0;
      const closedPrice = Number(row.closedprice) || 0;

      earnings[curr].advanceReceived += adv;

      if (row.status?.toLowerCase() === "closed" || row.fullpaymentdate) {
        earnings[curr].received += closedPrice > 0 ? closedPrice : adv;
      } else {
        const pending = closedPrice - adv;
        earnings[curr].pendingPayments += pending > 0 ? pending : 0;
      }

      // Monthly sales by currency
      if (row.createdAt) {
        const dateStr = String(row.createdAt);
        const monthPart = dateStr.length >= 7 ? dateStr.slice(5, 7) : "";
        const monthLabel = monthsMap[monthPart];
        if (monthLabel) {
          monthlySales[curr][monthLabel] += closedPrice;
        }
      }
    });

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