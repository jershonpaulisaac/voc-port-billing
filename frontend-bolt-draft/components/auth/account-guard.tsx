'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { authService } from '@/lib/api/services';
import { clearSession, getSession, type AuthSession, type StaffProfile } from '@/lib/auth/session';

type AccountType = AuthSession['accountType'];

export function AccountGuard({ accountType, children }: { accountType: AccountType; children: ReactNode }) {
  const router = useRouter();
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let active = true;
    const loginPath = accountType === 'vendor' ? '/vendor/login' : '/login';
    const session = getSession();

    if (!session) {
      router.replace(loginPath);
      return;
    }

    if (session.accountType !== accountType) {
      router.replace(session.accountType === 'staff' ? '/staff/dashboard' : '/vendor/dashboard');
      return;
    }

    const onExpired = (event: Event) => {
      const detail = (event as CustomEvent<{ accountType?: AccountType }>).detail;
      if (detail?.accountType === accountType) router.replace(loginPath);
    };
    window.addEventListener('voc-auth-expired', onExpired);
    const onPageShow = () => {
      if (!getSession()) {
        setReady(false);
        router.replace(loginPath);
      }
    };
    window.addEventListener('pageshow', onPageShow);

    void authService.verifyCurrentSession(accountType)
      .then(() => { if (active) setReady(true); })
      .catch(() => {
        clearSession();
        router.replace(loginPath);
      });

    return () => {
      active = false;
      window.removeEventListener('voc-auth-expired', onExpired);
      window.removeEventListener('pageshow', onPageShow);
    };
  }, [accountType, router]);

  if (!ready) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#f2f2f2] px-4 text-sm text-slate-600" aria-live="polite">
        Verifying account access…
      </main>
    );
  }

  return <>{children}</>;
}

export function PermissionGuard({
  permission,
  allowedRoles,
  allowedUnitCodes,
  children,
}: {
  permission: string;
  allowedRoles?: string[];
  allowedUnitCodes?: string[];
  children: ReactNode;
}) {
  const [allowed, setAllowed] = useState<boolean | null>(null);

  useEffect(() => {
    const session = getSession();

    if (!session || session.accountType !== 'staff') {
      setAllowed(false);
      return;
    }

    const profile = session.profile as StaffProfile;

    const hasPermission = profile.permissions.includes(permission);
    const isAdmin = profile.roles.includes('ADMIN');

    const hasAllowedRole =
      !allowedRoles ||
      profile.roles.some((role) => allowedRoles.includes(role));

    const hasAllowedUnit =
      !allowedUnitCodes ||
      profile.assigned_units?.some((unit) =>
        allowedUnitCodes.includes(unit.code)
      );

    setAllowed(
      hasPermission &&
      (isAdmin || (hasAllowedRole && hasAllowedUnit))
    );
  }, [allowedRoles, allowedUnitCodes, permission]);

  if (allowed === null) {
    return (
      <main className="flex min-h-[40vh] items-center justify-center text-sm text-slate-600" aria-live="polite">
        Checking permissions...
      </main>
    );
  }

  if (!allowed) {
    return (
      <main className="mx-auto max-w-2xl rounded-md border border-amber-200 bg-amber-50 px-4 py-5 text-sm text-amber-900" role="alert">
        Your account does not have permission to access this page.
      </main>
    );
  }

  return <>{children}</>;
}