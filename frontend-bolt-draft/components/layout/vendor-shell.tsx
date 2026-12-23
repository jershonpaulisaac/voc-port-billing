'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';
import { LayoutDashboard, FileText, LogOut } from 'lucide-react';
import { Logo } from '@/components/branding/logo';
import { Button } from '@/components/ui/button';
import { clearSession, getSession, type VendorProfile } from '@/lib/auth/session';

const navigation = [
  { label: 'Dashboard', href: '/vendor/dashboard', icon: LayoutDashboard },
  { label: 'My Bills', href: '/vendor/bills', icon: FileText },
];

export function VendorShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [profile, setProfile] = useState<VendorProfile | null>(null);

  useEffect(() => {
    const session = getSession();
    if (session?.accountType === 'vendor') setProfile(session.profile as VendorProfile);
  }, []);

  function logout() {
    clearSession();
    router.replace('/vendor/login');
  }

  return (
    <div className="min-h-screen bg-[#f2f2f2]">
      <header className="sticky top-0 z-20 border-b border-border bg-white">
        <div className="flex min-h-16 items-center justify-between gap-4 px-4 sm:px-6">
          <Logo />
          <div className="flex min-w-0 items-center gap-3">
            <div className="hidden min-w-0 text-right sm:block">
              <p className="truncate text-xs font-semibold text-slate-800">{profile?.company_name ?? 'Vendor account'}</p>
              <p className="text-[11px] text-slate-500">Vendor portal</p>
            </div>
            <Button type="button" variant="outline" size="sm" onClick={logout}>
              <LogOut className="mr-2 h-4 w-4" aria-hidden="true" /> Sign out
            </Button>
          </div>
        </div>
      </header>

      <div className="mx-auto flex max-w-[1600px]">
        <aside className="hidden w-60 shrink-0 border-r border-border bg-white md:block">
          <nav className="sticky top-16 space-y-1 p-4" aria-label="Vendor navigation">
            {navigation.map(({ label, href, icon: Icon }) => {
              const active = pathname === href || (href === '/vendor/bills' && pathname.startsWith('/vendor/bills/'));
              return (
                <Link key={href} href={href} aria-current={active ? 'page' : undefined}
                  className={`flex items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium transition-colors ${active ? 'bg-[#eaf1f3] text-[#16455a]' : 'text-muted-foreground hover:bg-[#eaf1f3] hover:text-[#16455a]'}`}>
                  <Icon className="h-4 w-4" aria-hidden="true" />{label}
                </Link>
              );
            })}
          </nav>
        </aside>

        <main className="min-w-0 flex-1">
          <nav className="flex gap-2 overflow-x-auto border-b border-border bg-white px-3 py-2 md:hidden" aria-label="Mobile vendor navigation">
            {navigation.map(({ label, href }) => (
              <Link key={href} href={href} className="whitespace-nowrap rounded-md px-3 py-2 text-xs font-medium text-muted-foreground hover:bg-[#eaf1f3] hover:text-[#16455a]">{label}</Link>
            ))}
          </nav>
          <div className="p-4 sm:p-6 lg:p-8">{children}</div>
        </main>
      </div>
    </div>
  );
}
