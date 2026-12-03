'use client';

import { CollapsibleGroup } from '@/components/tailgrids/core/collapsible';
import { cn } from '@/utils/cn';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import type { Key } from 'react-aria-components';
import { NAV_DATA } from './data';
import { CloseIcon, SidebarExpandedIcon, ThreeDots } from './icon';
import NavItem from './nav-item';
import { filterNavByAccess, findActiveGroupKey } from './utils';

function getCookieValue(name: string): string | null {
  if (typeof document === 'undefined') return null;
  const match = document.cookie
    .split('; ')
    .find((row) => row.startsWith(`${name}=`));
  return match ? decodeURIComponent(match.split('=')[1]) : null;
}

export default function Sidebar({
  isSidebarOpen,
  toggleSidebar,
  isMobileSheet = false,
  onItemClick,
  userRole,
  userPermissions,
}: {
  isSidebarOpen: boolean;
  toggleSidebar: () => void;
  isMobileSheet?: boolean;
  onItemClick?: () => void;
  userRole?: string;
  userPermissions?: string[];
}) {
  const pathname = usePathname();
  const [resolvedRole, setResolvedRole] = useState<string>(userRole || '');
  const [resolvedPermissions, setResolvedPermissions] = useState<string[]>(
    userPermissions || [],
  );

  useEffect(() => {
    if (userRole) {
      setResolvedRole(userRole);
    } else {
      const cookieRole = getCookieValue('userRole');
      if (cookieRole) setResolvedRole(cookieRole);
    }

    if (userPermissions && userPermissions.length > 0) {
      setResolvedPermissions(userPermissions);
    } else {
      const cookiePerms = getCookieValue('userPermissions');
      if (cookiePerms) {
        try {
          const parsed = JSON.parse(cookiePerms);
          if (Array.isArray(parsed)) setResolvedPermissions(parsed);
        } catch {
          setResolvedPermissions([]);
        }
      }
    }
  }, [userRole, userPermissions]);

  const visibleNavData = useMemo(
    () => filterNavByAccess(NAV_DATA, resolvedRole, resolvedPermissions),
    [resolvedRole, resolvedPermissions],
  );

  const activeGroupKey = useMemo(
    () => findActiveGroupKey(pathname, visibleNavData),
    [pathname, visibleNavData],
  );

  const [expandedKeys, setExpandedKeys] = useState<Set<Key>>(
    () => new Set<Key>(activeGroupKey ? [activeGroupKey] : []),
  );

  return (
    <div className='flex h-full flex-col overflow-hidden'>
      {/* Header */}
      <div
        className={cn(
          'flex items-center px-4 pt-7 text-text-primary',
          isSidebarOpen
            ? 'justify-between'
            : 'flex-col justify-center gap-4',
        )}
      >
        <Link href='/'>
          {isSidebarOpen ? (
            <img
              src='/images/logos/Chiron Properties Black Logo without background.png'
              alt='Logo'
              style={{ height: '40px', width: 'auto' }}
            />
          ) : (
            <img
              src='/images/logos/Asset_dark-logo.png'
              alt='Logo'
              style={{ height: '40px', width: 'auto' }}
            />
          )}
        </Link>

        <button
          onClick={() => toggleSidebar()}
          className={cn(
            'p-1.5 transition-colors',
            isMobileSheet
              ? 'rounded-lg text-icon-tertiary hover:bg-background-gray-primary hover:text-text-primary'
              : 'text-icon-tertiary hover:text-text-secondary',
          )}
          aria-label={isMobileSheet ? 'Close sidebar' : 'Toggle sidebar'}
        >
          {isMobileSheet ? <CloseIcon /> : <SidebarExpandedIcon />}
        </button>
      </div>

      {/* Navigation */}
      <nav
        className={cn(
          'scrollbar-thin flex-1 overflow-y-auto',
          isSidebarOpen ? 'mt-7 space-y-6 px-4' : 'mt-5 px-2',
        )}
      >
        <CollapsibleGroup
          expandedKeys={expandedKeys}
          onExpandedChange={setExpandedKeys}
        >
          {visibleNavData.map((section) => (
            <div key={section.label}>
              {isSidebarOpen ? (
                <p className='mt-6 mb-4 text-xs text-text-tertiary uppercase'>
                  {section.label}
                </p>
              ) : (
                section.label && (
                  <span className='flex items-center justify-center pt-6 pb-4 text-icon-secondary'>
                    <ThreeDots />
                  </span>
                )
              )}

              <div
                className={cn(
                  'space-y-1',
                  !isSidebarOpen && 'space-y-1.5',
                )}
              >
                {section.items.map((item) => (
                  <NavItem
                    key={item.title}
                    id={item.title}
                    icon={item.icon}
                    label={item.title}
                    href={'url' in item ? (item as any).url : '#'}
                    items={item.items}
                    collapsed={!isSidebarOpen}
                    onItemClick={onItemClick}
                  />
                ))}
              </div>
            </div>
          ))}
        </CollapsibleGroup>
      </nav>
    </div>
  );
}