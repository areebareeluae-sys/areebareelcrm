import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { db } from "@/db";
import { customer, leadcustomer } from "@/db/schema";
import { eq } from "drizzle-orm";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const leadId = String(body?.leadId || "").trim();
    const convertedBy = String(body?.createdBy || "").trim();

    if (!leadId) {
      return NextResponse.json(
        { success: false, message: "leadId is required" },
        { status: 400 }
      );
    }

    const [lead] = await db
      .select()
      .from(leadcustomer)
      .where(eq(leadcustomer.id, leadId))
      .limit(1);

    if (!lead) {
      return NextResponse.json(
        { success: false, message: "Lead customer not found" },
        { status: 404 }
      );
    }

    // Optional: prevent duplicate customer by phone if already exists
    const [existingCustomer] = await db
      .select({ id: customer.id })
      .from(customer)
      .where(eq(customer.phone, lead.phone))
      .limit(1);

    if (existingCustomer) {
      return NextResponse.json(
        {
          success: false,
          alreadyExists: true,
          customerId: existingCustomer.id,
          message: "This lead is already added as a customer.",
        },
        { status: 409 }
      );
    }

    const newCustomerId = crypto.randomUUID();

    await db.insert(customer).values({
      id: newCustomerId,
      refname: lead.refname || "",
      refnumber: lead.refnumber || "",
      refemail: lead.refemail || "",
      refaddress: lead.refaddress || "",
      fullname: lead.fullname,
      email: lead.email || "",
      phone: lead.phone,
      country: lead.country || "",
      city: lead.city || "",
      address: lead.address || "",
      tags: lead.tags || "",
      createdby: convertedBy || lead.createdby || "system",
      status: "Active",
    });

    return NextResponse.json({
      success: true,
      customerId: newCustomerId,
      message: "Lead added to customer table successfully.",
    });
  } catch (error) {
    console.error("Convert lead to customer error:", error);
    return NextResponse.json(
      { success: false, message: "Failed to convert lead to customer" },
      { status: 500 }
    );
  }
}