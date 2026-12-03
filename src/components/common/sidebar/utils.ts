import { NAV_DATA, type NavSection } from "./data";

export function isPathActive(href: string, pathname: string): boolean {
  if (!href) return false;
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(href + "/");
}

export function findActiveGroupKey(
  pathname: string,
  navData: NavSection[] = NAV_DATA,
): string | null {
  for (const section of navData) {
    for (const item of section.items) {
      if (item.items && item.items.length > 0) {
        const hasMatch = item.items.some(
          (child) => child.url && isPathActive(child.url, pathname),
        );
        if (hasMatch) return item.title;
      }
    }
  }
  return null;
}

function canAccessEntry(
  entry: { roles?: string[]; permission?: string },
  role: string,
  permissions: string[],
): boolean {
  if (role === "admin") return true;

  if (entry.roles && entry.roles.length > 0 && !entry.roles.includes(role)) {
    return false;
  }

  if (entry.permission && !permissions.includes(entry.permission)) {
    return false;
  }

  return true;
}

export function filterNavByAccess(
  navData: NavSection[],
  role: string = "sales",
  permissions: string[] = [],
): NavSection[] {
  const normalizedRole = (role || "sales").toLowerCase();

  return navData
    .map((section) => {
      const filteredItems = section.items
        .map((item) => {
          if (!canAccessEntry(item, normalizedRole, permissions)) {
            return null;
          }

          if (item.items && item.items.length > 0) {
            const filteredChildren = item.items.filter((sub) =>
              canAccessEntry(sub, normalizedRole, permissions),
            );
            if (filteredChildren.length === 0) return null;
            return { ...item, items: filteredChildren };
          }

          return item;
        })
        .filter((item): item is NonNullable<typeof item> => item !== null);

      return { ...section, items: filteredItems };
    })
    .filter((section) => section.items.length > 0);
}