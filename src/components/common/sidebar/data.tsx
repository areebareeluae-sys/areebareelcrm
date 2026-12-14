import {
  AlphabetIcon,
  HomeIcon,
  WindowIcon,
  TableIcon,
  AuthIcon,
  TaskIcon,
  UserGroupIcon,
  BuildingIcon,
  InvoiceIcon,
  LetterIcon,
  Widget4Icon,
} from "./icon";

export type NavSubItem = {
  title: string;
  url?: string;
  roles?: string[];
  permission?: string;
};

export type NavGroupItem = {
  title: string;
  icon: React.ReactNode;
  url?: string;
  roles?: string[];
  permission?: string;
  items?: NavSubItem[];
};

export type NavSection = {
  label: string;
  items: NavGroupItem[];
};

export const NAV_DATA: NavSection[] = [
  {
    label: "MAIN MENU",
    items: [
      {
        title: "Dashboards",
        icon: <HomeIcon />,
        permission: "view_dashboard",
        items: [
          {
            title: "CRM Dashboard",
            url: "/dashboard",
            permission: "view_dashboard",
          },
          {
            title: "Lead Dashboard",
            url: "/leaddashboard",
            permission: "followup_leads",
          },
        ],
      },
      {
        title: "Leads",
        icon: <WindowIcon />,
        items: [
          {
            title: "Add Leads",
            url: "/leadcustomer/add-customer",
            permission: "add_leads",
          },
          {
  title: "Assign Leads",
  url: "/leads/assign",
  permission: "assign_leads", // Admin ko ye permission de dein, sales ko na dein
},
 {
  title: "Reassign Leads",
  url: "/leads/unassign",
  permission: "assign_leads", // Admin ko ye permission de dein, sales ko na dein
},
          {
            title: "List Leads",
            url: "/leadcustomer/list",
            permission: "view_leads",
          },
          {
            title: "Follow up",
            url: "/leads/followup",
            permission: "followup_leads",
          },
        ],
      },
      {
        title: "Security Guards & Buildings",
        icon: <AuthIcon />,
        permission: "manage_guards",
        items: [
          {
            title: "Add Security Guards & Buildings",
            url: "/security-guards",
            permission: "manage_guards",
          },
          {
            title: "Security Guards & Buildings List",
            url: "/security-guards/list",
            permission: "manage_guards",
          },
        ],
      },
      {
        title: "Customers",
        icon: <UserGroupIcon />,
        items: [
          {
            title: "Add Customers",
            url: "/customers/add-customer",
            permission: "add_customers",
          },
          {
            title: "Customers List",
            url: "/customers/list",
            permission: "view_customers",
          },
        ],
      },
      {
        title: "Dealers",
        icon: <UserGroupIcon />,
        permission: "manage_dealers",
        items: [
          {
            title: "Pending Dealers",
            url: "/dealers",
            permission: "manage_dealers",
          },
          {
            title: "List Dealers",
            url: "/dealers-management",
            permission: "manage_dealers",
          },
        ],
      },
      {
        title: "Property",
        icon: <BuildingIcon />,
        items: [
          {
            title: "Add Property",
            url: "/property/add-property",
            permission: "add_property",
          },
          {
            title: "Property List",
            url: "/property/list",
            permission: "view_property",
          },
        ],
      },
      {
        title: "Invoices",
        icon: <InvoiceIcon />,
        permission: "manage_invoices",
        items: [
          {
            title: "Generate Invoices",
            url: "/invoice/gr-invoice",
            permission: "manage_invoices",
          },
          {
            title: "Invoice List",
            url: "/invoice/list",
            permission: "manage_invoices",
          },
        ],
      },
      {
        title: "Purchase Orders",
        icon: <TaskIcon />,
        permission: "manage_po",
        items: [
          {
            title: "Generate Purchase Order",
            url: "/property/sale",
            permission: "manage_po",
          },
          {
            title: "Purchase Order List",
            url: "/property/purchase-orders",
            permission: "manage_po",
          },
        ],
      },
      {
        title: "Meta",
        icon: <LetterIcon />,
        permission: "view_meta_logs",
        items: [
          {
            title: "Log Report",
            url: "/meta-logs",
            permission: "view_meta_logs",
          }, 
          {
            title: "Meta Settings",
            url: "/settings/metasettings",
            permission: "view_meta_logs",
          },
        ],
      },
      {
        title: "Upload",
        icon: <TableIcon />,
        permission: "upload_guards_data",
        items: [
          {
            title: "Upload Gards Data",
            url: "/uploadinformation",
            permission: "upload_guards_data",
          },
        ],
      },
      {
        title: "Search",
        icon: <AlphabetIcon />,
        permission: "overall_search",
        items: [
          {
            title: "Overall Search",
            url: "/search",
            permission: "overall_search",
          },
        ],
      },
      
      {
        title: "Users",
        icon: <Widget4Icon />,
        permission: "manage_users",
        roles: ["admin"],
        items: [
          {
            title: "Add User",
            url: "/users/create",
            permission: "manage_users",
            roles: ["admin"],
          },
        ],
      },

    ],
  },
];