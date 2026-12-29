'use client';

import { useEffect, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { getSession, type StaffProfile } from '@/lib/auth/session';

export function StaffPermissionLink({ permission, href, children, mobile = false, allowedRoles, allowedUnitCodes }: {
  permission: string;
  href: string;
  children: ReactNode;
  mobile?: boolean;
  allowedRoles?: string[];
  allowedUnitCodes?: string[];
}) {
  const [allowed, setAllowed] = useState(false);
  useEffect(() => {
    const session = getSession();
    if (session?.accountType !== 'staff') { setAllowed(false); return; }
    const profile = session.profile as StaffProfile;
    const isAdmin = profile.roles.includes('ADMIN');
    const roleAllowed = !allowedRoles || profile.roles.some((role) => allowedRoles.includes(role));
    const unitAllowed = !allowedUnitCodes || profile.assigned_units?.some((unit) => allowedUnitCodes.includes(unit.code));
    setAllowed(profile.permissions.includes(permission) && (isAdmin || (roleAllowed && unitAllowed)));
  }, [allowedRoles, allowedUnitCodes, permission]);
  if (!allowed) return null;
  const className = mobile
    ? 'whitespace-nowrap rounded-md px-3 py-2 text-xs font-medium text-muted-foreground hover:bg-[#eaf1f3] hover:text-[#2b6777]'
    : 'flex items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-[#eaf1f3] hover:text-[#2b6777]';
  return <Link href={href} className={className}>{children}</Link>;
}
