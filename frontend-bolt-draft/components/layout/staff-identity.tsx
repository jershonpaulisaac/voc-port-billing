'use client';

import { useEffect, useState } from 'react';
import { getSession, type StaffProfile } from '@/lib/auth/session';

const ROLE_LABELS: Record<string, string> = {
  ADMIN: 'Admin',
  DAK_STAFF: 'DAK Staff',
  DEPARTMENT_STAFF: 'Department Staff',
  MANAGEMENT_VIEWER: 'Management Viewer',
  CASH_STAFF: 'Cash Staff',
};

export function StaffIdentity() {
  const [profile, setProfile] = useState<StaffProfile | null>(null);

  useEffect(() => {
    const session = getSession();
    if (session?.accountType === 'staff') setProfile(session.profile as StaffProfile);
  }, []);

  if (!profile) return <span className="text-xs text-muted-foreground">Staff account</span>;

  const role = profile.roles.map((code) => ROLE_LABELS[code] ?? code.replaceAll('_', ' ')).join(', ');
  const units = profile.assigned_units?.map((unit) => unit.name).filter(Boolean) ?? [];

  return (
    <div className="min-w-0 text-right leading-tight">
      <p className="truncate text-sm font-semibold text-foreground">{profile.full_name}</p>
      <p className="truncate text-[11px] text-muted-foreground">
        {role || 'No role'} · {units.length ? units.join(', ') : 'No workflow unit assigned'}
      </p>
    </div>
  );
}
