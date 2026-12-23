import type { ReactNode } from 'react';
import { AccountGuard } from '@/components/auth/account-guard';
import { VendorShell } from '@/components/layout/vendor-shell';

export default function VendorPortalLayout({ children }: { children: ReactNode }) {
  return (
    <AccountGuard accountType="vendor">
      <VendorShell>{children}</VendorShell>
    </AccountGuard>
  );
}
