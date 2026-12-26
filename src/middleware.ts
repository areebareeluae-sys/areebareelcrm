import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

const publicRoutes = ['/login', '/privacy-policy'];

type RoutePermissionRule = {
  prefix: string;
  permission?: string | string[];
};

const ROUTE_PERMISSIONS: RoutePermissionRule[] = [
  { prefix: '/dashboard', permission: ['view_dashboard', 'view_leads_dashboard'] },

  // Leads
  { prefix: '/leadcustomer/add-customer', permission: 'add_leads' },
  { prefix: '/leadcustomer/list', permission: 'view_leads' },
  { prefix: '/leads', permission: ['followup_leads', 'assign_leads', 'reassign_leads', 'view_leads_dashboard'] },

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
  { prefix: '/invoice', permission: ['generate_invoices', 'list_invoices', 'delete_invoices'] },
  { prefix: '/property/sale', permission: ['manage_po', 'list_po'] },
  { prefix: '/property/purchase-orders', permission: ['manage_po', 'list_po'] },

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

  if (Array.isArray(matchedRule.permission)) {
    return matchedRule.permission.some((perm) => permissions.includes(perm));
  }

  return permissions.includes(matchedRule.permission);
}

function getOperationFromMethod(
  method: string,
): 'CREATE' | 'UPDATE' | 'DELETE' | null {
  switch (method.toUpperCase()) {
    case 'POST':
      return 'CREATE';
    case 'PUT':
    case 'PATCH':
      return 'UPDATE';
    case 'DELETE':
      return 'DELETE';
    default:
      return null;
  }
}

function guessTableFromPath(pathname: string): string {
  const clean = pathname.replace(/^\/api\//, '').split('/').filter(Boolean);
  if (clean.length === 0) return 'unknown';

  if (clean[0] === 'property' && clean[1] === 'invoice') return 'crminvoice';
  if (clean[0] === 'property') return 'property';
  if (clean[0] === 'lead' || clean[0] === 'leads') return 'leadcustomer';
  if (clean[0] === 'users' || clean[0] === 'user') return 'users';

  return clean[clean.length - 1] || clean[0];
}

function getClientIp(request: NextRequest): string {
  const forwardedFor = request.headers.get('x-forwarded-for');
  if (forwardedFor) {
    return forwardedFor.split(',')[0].trim();
  }
  return (
    request.headers.get('x-real-ip')?.trim() ||
    request.headers.get('cf-connecting-ip')?.trim() ||
    'Unknown IP'
  );
}

function dispatchApiActivityLog(request: NextRequest, pathname: string) {
  const method = request.method.toUpperCase();
  const operation = getOperationFromMethod(method);

  if (
    !operation ||
    !pathname.startsWith('/api/') ||
    pathname.startsWith('/api/internal/activity-log')
  ) {
    return;
  }

  const userId =
    request.cookies.get('userId')?.value ||
    request.cookies.get('user_id')?.value ||
    null;

  const ipAddress = getClientIp(request);
  const tableName = guessTableFromPath(pathname);
  const createdAt = new Date().toISOString();
  const logUrl = new URL('/api/internal/activity-log', request.url);

  fetch(logUrl.toString(), {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-internal-activity-log': '1',
    },
    body: JSON.stringify({
      userId,
      ipAddress,
      operation,
      method,
      tableName,
      path: pathname,
      createdAt,
    }),
  }).catch((err) => {
    console.error('Middleware activity log dispatch failed:', err);
  });
}

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // 1. Kisi bhi API Create / Update / Delete request ka auto activity log bhejein
  if (pathname.startsWith('/api/')) {
    dispatchApiActivityLog(request, pathname);
    return NextResponse.next();
  }

  // 2. Public routes check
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
    '/api/:path*',
  ],
};