export const ALL_PERMISSIONS = [
  { key: 'view_dashboard', label: 'CRM Dashboard' },
  { key: 'add_leads', label: 'Add Leads' },
  { key: 'view_leads', label: 'List Leads' },
  { key: 'followup_leads', label: 'Follow up' },
  { key: 'manage_guards', label: 'Add & List Security Guards & Buildings' },
  { key: 'add_customers', label: 'Add Customers' },
  { key: 'view_customers', label: 'Customers List' },
  { key: 'manage_dealers', label: 'Pending & List Dealers' },
  { key: 'add_property', label: 'Add Property' },
  { key: 'view_property', label: 'Property List' },
  { key: 'manage_invoices', label: 'Generate & List Invoices' },
  { key: 'manage_po', label: 'Generate & List Purchase Orders' },
  { key: 'view_meta_logs', label: 'Meta Log Report' },
  { key: 'upload_guards_data', label: 'Upload Gards Data' },
  { key: 'overall_search', label: 'Overall Search' },
  { key: 'manage_users', label: 'Add User / User Management' },
] as const;

export type PermissionKey = (typeof ALL_PERMISSIONS)[number]['key'];

export const ROLE_PRESETS: Record<string, PermissionKey[]> = {
  admin: ALL_PERMISSIONS.map((p) => p.key),
  manager: [
    'view_dashboard',
    'add_leads',
    'view_leads',
    'followup_leads',
    'manage_guards',
    'add_customers',
    'view_customers',
    'manage_dealers',
    'add_property',
    'view_property',
    'manage_invoices',
    'manage_po',
    'upload_guards_data',
    'overall_search',
  ],
  sales: [
    'view_dashboard',
    'add_leads',
    'view_leads',
    'followup_leads',
    'add_customers',
    'view_customers',
    'view_property',
    'overall_search',
  ],
  security_lead: [
    'view_dashboard',
    'manage_guards',
    'upload_guards_data',
    'overall_search',
  ],
  viewer: [
    'view_dashboard',
    'view_leads',
    'view_customers',
    'view_property',
    'overall_search',
  ],
};

export function parsePermissions(raw: string | null | undefined): string[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function hasPermission(
  userPermissionsRaw: string | null | undefined,
  role: string | null | undefined,
  required: PermissionKey
): boolean {
  if ((role || '').toLowerCase() === 'admin') return true;
  return parsePermissions(userPermissionsRaw).includes(required);
}