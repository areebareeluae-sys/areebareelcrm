import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

const publicRoutes = ['/login', '/privacy-policy'];

type RoutePermissionRule = {
  prefix: string;
  permission?: string;
};

const ROUTE_PERMISSIONS: RoutePermissionRule[] = [
  { prefix: '/dashboard', permission: 'view_dashboard' },

  // Leads
  { prefix: '/leadcustomer/add-customer', permission: 'add_leads' },
  { prefix: '/leadcustomer/list', permission: 'view_leads' },
  { prefix: '/leads', permission: 'followup_leads' },

  // Security Guards & Upload
  { prefix: '/security-guards', permission: 'manage_guards' },
  { prefix: '/uploadinformation', permission: 'upload_guards_data' },

  // Customers
  { prefix: '/customers/add-customer', permission: 'add_customers' },
  { prefix: '/customers/list', permission: 'view_customers' },

  // Dealers
  { prefix: '/dealers', permission: 'manage_dealers' },
  { prefix: '/dealers-management', permission: 'manage_dealers' },

  // Property
  { prefix: '/property/add-property', permission: 'add_property' },
  { prefix: '/property/list', permission: 'view_property' },

  // Invoices & Purchase Orders
  { prefix: '/invoice', permission: 'manage_invoices' },
  { prefix: '/property/sale', permission: 'manage_po' },
  { prefix: '/property/purchase-orders', permission: 'manage_po' },

  // Meta, Search, Users
  { prefix: '/meta-logs', permission: 'view_meta_logs' },
  { prefix: '/search', permission: 'overall_search' },
  { prefix: '/users', permission: 'manage_users' },

  // Profile
  { prefix: '/profile' },
];

function parsePermissionsCookie(raw?: string): string[] {
  if (!raw) return [];
  try {
    const decoded = decodeURIComponent(raw);
    const parsed = JSON.parse(decoded);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
}

function hasPagePermission(
  pathname: string,
  role: string,
  permissions: string[],
): boolean {
  if ((role || '').toLowerCase() === 'admin') return true;

  const sortedRules = [...ROUTE_PERMISSIONS].sort(
    (a, b) => b.prefix.length - a.prefix.length,
  );

  const matchedRule = sortedRules.find(
    (rule) => pathname === rule.prefix || pathname.startsWith(rule.prefix + '/'),
  );

  if (!matchedRule) return false;
  if (!matchedRule.permission) return true;

  return permissions.includes(matchedRule.permission);
}

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (publicRoutes.includes(pathname) || pathname.startsWith('/privacy-policy')) {
    return NextResponse.next();
  }

  const isLoggedIn = request.cookies.get('isLoggedIn')?.value === 'true';
  const isAuthRoute = pathname === '/' || pathname === '/login';

  if (!isLoggedIn && !isAuthRoute) {
    return NextResponse.redirect(new URL('/login', request.url));
  }

  if (isLoggedIn && isAuthRoute) {
    return NextResponse.redirect(new URL('/dashboard', request.url));
  }

  if (isLoggedIn) {
    const userRole = request.cookies.get('userRole')?.value || '';
    const userPermissions = parsePermissionsCookie(
      request.cookies.get('userPermissions')?.value,
    );

    if (!hasPagePermission(pathname, userRole, userPermissions)) {
      const fallbackUrl = new URL(
        userPermissions.includes('view_dashboard') ? '/dashboard' : '/profile',
        request.url,
      );
      fallbackUrl.searchParams.set('accessDenied', '1');
      return NextResponse.redirect(fallbackUrl);
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    '/',
    '/login',
    '/dashboard/:path*',
    '/profile/:path*',
    '/users/:path*',
    '/leadcustomer/:path*',
    '/leads/:path*',
    '/security-guards/:path*',
    '/customers/:path*',
    '/dealers/:path*',
    '/dealers-management/:path*',
    '/property/:path*',
    '/invoice/:path*',
    '/meta-logs/:path*',
    '/uploadinformation/:path*',
    '/search/:path*',
  ],
};