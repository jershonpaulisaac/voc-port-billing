import type { ReactNode } from 'react';
import { AccountGuard } from '@/components/auth/account-guard';

export default function StaffLayout({ children }: { children: ReactNode }) {
  return <AccountGuard accountType="staff">{children}</AccountGuard>;
}
