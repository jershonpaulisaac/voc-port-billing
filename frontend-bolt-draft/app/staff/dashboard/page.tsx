'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { StaffShell } from '@/components/layout/staff-shell';
import { StatCard, PageHeader, EmptyState } from '@/components/layout/page-header';
import { StatusBadge } from '@/components/bills/status-badge';
import { dashboardService } from '@/lib/api/services';
import { formatMoney, formatDateTime } from '@/lib/format';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { FilePlus2, Files,ArrowRight } from 'lucide-react';
import { StaffPermissionLink } from '@/components/layout/staff-permission-link';

type Stats = Awaited<ReturnType<typeof dashboardService.stats>>;

export default function StaffDashboardPage() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    dashboardService.stats()
      .then(setStats)
      .catch(() => setError('Could not load dashboard data. The backend may be unavailable.'));
  }, []);

  const recentBills = stats?.bills.slice(0, 5) ?? [];

  return (
    <StaffShell>
      <div className="space-y-6">
        <PageHeader
          title="Dashboard"
          description="Overview of bill movement across the port."
        >
          <StaffPermissionLink permission="bills.register" allowedRoles={["ADMIN", "DAK_STAFF"]} href="/staff/bills/register">
            <FilePlus2 className="mr-2 h-4 w-4" /> Register Bill
          </StaffPermissionLink>
        </PageHeader>

        {error ? (
          <div className="rounded-md border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">{error}</div>
        ) : !stats ? (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {Array.from({ length: 8 }).map((_, i) => <Skeleton key={i} className="h-24" />)}
          </div>
        ) : (
          <>
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <StatCard label="Total Bills" value={stats.total} tone="primary"/>
              <StatCard label="At DAK" value={stats.atDak} hint="awaiting dispatch" />
              <StatCard label="At Departments" value={stats.atDepartments} />
              <StatCard label="At Finance" value={stats.atFinance} hint="concurrence in progress" />
              <StatCard label="At Cash" value={stats.atCash}  hint="payment preparation" />
              <StatCard label="Paid Bills" value={stats.paid} tone="accent"  />
              <StatCard label="On Hold" value={stats.onHold} tone="warning"  />
              <div className="rounded-lg border border-border bg-white p-4 shadow-sm">
                <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Quick actions</p>
                <div className="mt-2 flex flex-col gap-1.5">
                  <Button asChild variant="ghost" size="sm" className="justify-start px-2">
                    <Link href="/staff/bills"><Files className="mr-2 h-4 w-4" />Browse all bills</Link>
                  </Button>
                  <Button asChild variant="ghost" size="sm" className="justify-start px-2">
                    <Link href="/staff/bills"><Files className="mr-2 h-4 w-4" />Review bill records</Link>
                  </Button>
                </div>
              </div>
            </div>

            <section className="rounded-lg border border-border bg-white shadow-sm">
              <header className="flex items-center justify-between border-b border-border px-4 py-3">
                <h2 className="text-sm font-semibold text-foreground">Recent bills returned by the dashboard API</h2>
                <Button asChild variant="ghost" size="sm"><Link href="/staff/bills">View bills <ArrowRight className="ml-1 h-3.5 w-3.5" /></Link></Button>
              </header>
              {recentBills.length ? <div className="overflow-x-auto"><table className="w-full text-sm"><tbody className="divide-y divide-border">{recentBills.map((bill) => (
                <tr key={bill.id} className="hover:bg-muted/50">
                  <td className="px-4 py-2.5"><Link href={`/staff/bills/${bill.id}`} className="font-mono text-xs font-medium text-brand hover:underline">{bill.trackingRef}</Link><p className="mt-0.5 text-xs text-muted-foreground">Invoice {bill.vendorInvoiceNo}</p></td>
                  <td className="px-4 py-2.5 text-right tabular-nums">{formatMoney(bill.amount, bill.currency)}</td>
                  <td className="px-4 py-2.5 text-right"><StatusBadge status={bill.status} /><p className="mt-1 text-xs text-muted-foreground">Registered {formatDateTime(bill.registeredOn)}</p></td>
                </tr>
              ))}</tbody></table></div> : <div className="p-4"><EmptyState title="No recent bills" description="The dashboard API returned no recent bill records." /></div>}
            </section>

          </>
        )}
      </div>
    </StaffShell>
  );
}
