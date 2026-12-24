import type React from "react";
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
  permissions?: string[];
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
        permissions: ["view_dashboard", "view_leads_dashboard"],
        items: [
          {
            title: "CRM Dashboard",
            url: "/dashboard",
            permission: "view_dashboard",
          },
          {
            title: "Lead Dashboard",
            url: "/leaddashboard",
            permission: "view_leads_dashboard",
          },
        ],
      },
      {
        title: "Leads",
        icon: <WindowIcon />,
        permissions: [
          "add_leads",
          "assign_leads",
          "reassign_leads",
          "view_leads",
          "followup_leads",
        ],
        items: [
          {
            title: "Add Leads",
            url: "/leadcustomer/add-customer",
            permission: "add_leads",
          },
          {
            title: "Assign Leads",
            url: "/leads/assign",
            permission: "assign_leads",
          },
          {
            title: "Reassign Leads",
            url: "/leads/unassign",
            permission: "reassign_leads",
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
        permissions: ["add_customers", "view_customers"],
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
        permissions: ["add_property", "view_property"],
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
        permissions: ["generate_invoices", "list_invoices", "delete_invoices"],
        items: [
          {
            title: "Generate Invoices",
            url: "/invoice/gr-invoice",
            permission: "generate_invoices",
          },
          {
            title: "Invoice List",
            url: "/invoice/list",
            permission: "list_invoices",
          },
          {
            title: "Delete Invoice",
            url: "/invoice/deleteinvoice",
            permission: "delete_invoices",
          },
        ],
      },
      {
        title: "Purchase Orders",
        icon: <TaskIcon />,
        permissions: ["manage_po", "list_po"],
        items: [
          {
            title: "Generate Purchase Order",
            url: "/property/sale",
            permission: "manage_po",
          },
          {
            title: "Purchase Order List",
            url: "/property/purchase-orders",
            permission: "list_po",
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
            title: "Upload Guards Data",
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
        items: [
          {
            title: "Add User",
            url: "/users/create",
            permission: "manage_users",
          },
        ],
      },
    ],
  },
];