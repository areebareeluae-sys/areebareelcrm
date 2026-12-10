import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { db } from '@/db';
import { customer, property, securityGuards, leadcustomer } from '@/db/schema';
import { eq, or } from 'drizzle-orm';

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const cityQuery = searchParams.get('city') || '';
    const tagQuery = searchParams.get('tag') || '';
    const searchQuery = searchParams.get('search') || '';

    // Cookies se current user aur role hasil karna
    const cookieStore = await cookies();
    const isLoggedIn = cookieStore.get('isLoggedIn')?.value;
    const userId = cookieStore.get('userId')?.value;
    const userRole = cookieStore.get('userRole')?.value || 'sales';
    const isAdmin = userRole.toLowerCase() === 'admin';

    // 1. Teeno existing tables se data fetch karna
    const customersList = await db.select().from(customer);
    const propertiesList = await db.select().from(property);
    const guardsList = await db.select().from(securityGuards);

    // 2. Role ke mutabiq Leads fetch karna
    let leadsList: any[] = [];
    if (isLoggedIn === 'true' && userId) {
      if (isAdmin) {
        // Admin sab leads dekh sakta hai
        leadsList = await db.select().from(leadcustomer);
      } else {
        // Non-admin sirf apni assigned ya apni banayi hui leads dekh sakta hai
        leadsList = await db
          .select()
          .from(leadcustomer)
          .where(
            or(
              eq(leadcustomer.assignedTo, userId),
              eq(leadcustomer.createdby, userId)
            )
          );
      }
    }

    let filteredCustomers = customersList;
    let filteredProperties = propertiesList;
    let filteredGuards = guardsList;
    let filteredLeads = leadsList;

    // City filter apply karna
    if (cityQuery) {
      const q = cityQuery.toLowerCase();
      filteredCustomers = filteredCustomers.filter((c) => c.city?.toLowerCase().includes(q));
      filteredProperties = filteredProperties.filter((p) => p.city?.toLowerCase().includes(q));
      filteredLeads = filteredLeads.filter((l) => l.city?.toLowerCase().includes(q));
    }

    // Tag filter apply karna
    if (tagQuery) {
      const q = tagQuery.toLowerCase();
      filteredCustomers = filteredCustomers.filter((c) => c.tags?.toLowerCase().includes(q));
      filteredProperties = filteredProperties.filter((p) => p.tags?.toLowerCase().includes(q));
      filteredGuards = filteredGuards.filter((g) => g.tags?.toLowerCase().includes(q));
      filteredLeads = filteredLeads.filter((l) => l.tags?.toLowerCase().includes(q));
    }

    // General Search query apply karna
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      filteredCustomers = filteredCustomers.filter(
        (c) => c.fullname?.toLowerCase().includes(q) || c.phone?.toLowerCase().includes(q)
      );
      filteredProperties = filteredProperties.filter(
        (p) => p.title?.toLowerCase().includes(q) || p.type?.toLowerCase().includes(q)
      );
      filteredGuards = filteredGuards.filter(
        (g) => g.securityGuard?.toLowerCase().includes(q) || g.buildingName?.toLowerCase().includes(q)
      );
      filteredLeads = filteredLeads.filter(
        (l) =>
          l.fullname?.toLowerCase().includes(q) ||
          l.phone?.toLowerCase().includes(q) ||
          l.project?.toLowerCase().includes(q)
      );
    }

    return NextResponse.json({
      success: true,
      customers: filteredCustomers,
      properties: filteredProperties,
      guards: filteredGuards,
      leads: filteredLeads,
    });
  } catch (error) {
    console.error('Error fetching data:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}