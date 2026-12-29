import Link from 'next/link';
import type { ReactNode } from 'react';
import {
  LayoutDashboard,
  FileText,
  FilePlus2,
  Paperclip,
} from 'lucide-react';
import { Logo } from '@/components/branding/logo';
import { StaffManagementLink } from '@/components/layout/staff-management-link';
import { VendorManagementLink } from '@/components/layout/vendor-management-link';
import { StaffPermissionLink } from '@/components/layout/staff-permission-link';
import { StaffLogoutButton } from '@/components/layout/staff-logout-button';
import { StaffIdentity } from '@/components/layout/staff-identity';

const navigation = [
  { label: 'Dashboard', href: '/staff/dashboard', icon: LayoutDashboard },
  { label: 'All Bills', href: '/staff/bills', icon: FileText },
  { label: 'Attachments', href: '/staff/attachments', icon: Paperclip },
];

export function StaffShell({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen bg-[#f2f2f2]">
      <header className="sticky top-0 z-20 border-b border-border bg-white">
        <div className="flex min-h-16 items-center justify-between px-4 sm:px-6">
          <Logo />
          <div className="flex items-center gap-2">
            <div className="max-w-[40vw] sm:max-w-sm"><StaffIdentity /></div>
            <StaffLogoutButton />
          </div>
        </div>
      </header>

      <div className="flex w-full">
        <aside className="hidden w-60 shrink-0 border-r border-border bg-white md:block">
          <nav className="sticky top-16 space-y-1 p-4" aria-label="Staff navigation">
            {navigation.map(({ label, href, icon: Icon }) => (
              <Link
                key={href}
                href={href}
                className="flex items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-[#eaf1f3] hover:text-[#2b6777]"
              >
                <Icon className="h-4 w-4" />
                {label}
              </Link>
            ))}
            <StaffPermissionLink permission="bills.register" allowedRoles={["DAK_STAFF"]} allowedUnitCodes={["UNIT-DAK"]} href="/staff/bills/register">
              <FilePlus2 className="h-4 w-4" aria-hidden="true" />Register Bill
            </StaffPermissionLink>
            <StaffManagementLink />
            <VendorManagementLink />
          </nav>
        </aside>

        <main className="min-w-0 flex-1">
          <nav
            className="flex gap-2 overflow-x-auto border-b border-border bg-white px-3 py-2 md:hidden"
            aria-label="Mobile staff navigation"
          >
            {navigation.map(({ label, href }) => (
              <Link
                key={href}
                href={href}
                className="whitespace-nowrap rounded-md px-3 py-2 text-xs font-medium text-muted-foreground hover:bg-[#eaf1f3] hover:text-[#2b6777]"
              >
                {label}
              </Link>
            ))}
            <StaffPermissionLink mobile permission="bills.register" allowedRoles={["DAK_STAFF"]} allowedUnitCodes={["UNIT-DAK"]} href="/staff/bills/register">Register Bill</StaffPermissionLink>
            <StaffManagementLink mobile />
            <VendorManagementLink mobile />
          </nav>

          <div className="p-4 sm:p-6 lg:p-8">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
