export const ALL_PERMISSIONS = [
  { key: 'view_dashboard', label: 'CRM Dashboard' },
  { key: 'view_leads_dashboard', label: 'Leads Dashboard' },
  { key: 'add_leads', label: 'Add Leads' },
   { key: 'assign_leads', label: 'Assign Leads' },
    { key: 'reassign_leads', label: 'Reassign Leads' },
  { key: 'view_leads', label: 'List Leads' },
  { key: 'followup_leads', label: 'Follow up' },

  { key: 'manage_guards', label: 'Add & List Security Guards & Buildings' },
  { key: 'add_customers', label: 'Add Customers' },
  { key: 'view_customers', label: 'Customers List' },

  { key: 'manage_dealers', label: 'Pending & List Dealers' },

  { key: 'add_property', label: 'Add Property' },
  { key: 'view_property', label: 'Property List' },

  { key: 'generate_invoices', label: 'Generate Invoices' },
{ key: 'list_invoices', label: 'List Invoices' },
{ key: 'delete_invoices', label: 'Delete Invoices' },


  { key: 'manage_po', label: 'Generate Purchase Orders' },
  { key: 'list_po', label: 'List Purchase Orders' },


  { key: 'view_meta_logs', label: 'All Meta Settings' },
  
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
    'generate_invoices',
    'list_invoices',
    'delete_invoices',
    'manage_po',
    'list_po',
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