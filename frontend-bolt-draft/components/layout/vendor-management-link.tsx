'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Building2 } from 'lucide-react';
import { getSession, type StaffProfile } from '@/lib/auth/session';

export function VendorManagementLink({ mobile = false }: { mobile?: boolean }) {
  const [allowed, setAllowed] = useState(false);

  useEffect(() => {
    const session = getSession();

    if (session?.accountType === 'staff') {
      setAllowed(
        (session.profile as StaffProfile).permissions.includes('vendors.manage')
      );
    }
  }, []);

  if (!allowed) return null;

  if (mobile) {
    return (
      <Link
        href="/staff/vendors"
        className="whitespace-nowrap rounded-md px-3 py-2 text-xs font-medium text-muted-foreground hover:bg-[#eaf1f3] hover:text-[#2b6777]"
      >
        Vendor Management
      </Link>
    );
  }

  return (
    <Link
      href="/staff/vendors"
      className="flex items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-[#eaf1f3] hover:text-[#2b6777]"
    >
      <Building2 className="h-4 w-4" aria-hidden="true" />
      Vendor Management
    </Link>
  );
}
