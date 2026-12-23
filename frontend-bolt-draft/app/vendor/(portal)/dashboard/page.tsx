'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { AlertCircle} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { EmptyState, PageHeader, StatCard } from '@/components/layout/page-header';
import { Skeleton } from '@/components/ui/skeleton';
import { StatusBadge } from '@/components/bills/status-badge';
import { formatDate, formatMoney } from '@/lib/format';
import { vendorService } from '@/lib/api/services';
import { getSession, type VendorProfile } from '@/lib/auth/session';
import type { Bill } from '@/types';

export default function VendorDashboardPage() {
  const [bills, setBills] = useState<Bill[] | null>(null);
  const [companyName, setCompanyName] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const session = getSession();
    if (session?.accountType === 'vendor') setCompanyName((session.profile as VendorProfile).company_name);
    void vendorService.allMyBills().then(setBills).catch((cause: unknown) => {
      setError(cause instanceof Error ? cause.message : 'Could not load your bills.');
    });
  }, []);

  const total = bills?.length ?? 0;
  const processing = bills?.filter((bill) => bill.status === 'IN_PROGRESS').length ?? 0;
  const paid = bills?.filter((bill) => bill.status === 'PAID').length ?? 0;
  const attention = bills?.filter((bill) => bill.status === 'ON_HOLD').length ?? 0;

  return (
    <div className="space-y-6">
      <PageHeader title={companyName ? `Welcome, ${companyName}` : 'Vendor dashboard'} description="A current view of the bills registered to your vendor account." />

      {error ? (
        <div role="alert" className="flex items-start gap-2 rounded-md border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />{error}
        </div>
      ) : bills === null ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{Array.from({ length: 4 }).map((_, index) => <Skeleton key={index} className="h-24" />)}</div>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard label="Total bills submitted" value={total} />
            <StatCard label="Currently processing" value={processing}  hint="Status: In progress" />
            <StatCard label="Completed / paid" value={paid}  tone="accent" hint="Status: Paid" />
            <StatCard label="Requiring attention" value={attention}  tone="warning" hint="Status: On hold" />
          </div>

          <section className="rounded-lg border border-border bg-white shadow-sm">
            <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-3">
              <div><h2 className="text-sm font-semibold text-foreground">Recent bills</h2><p className="mt-0.5 text-xs text-muted-foreground">Latest records returned by your bill list.</p></div>
              <Button asChild variant="outline" size="sm"><Link href="/vendor/bills">View all bills</Link></Button>
            </header>
            {bills.length === 0 ? <div className="p-4"><EmptyState title="No bills submitted" description="No bill records are associated with this vendor account." /></div> : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[700px] text-sm">
                  <thead className="bg-slate-50 text-left text-xs text-slate-600"><tr><th scope="col" className="px-4 py-3 font-medium">Tracking reference</th><th scope="col" className="px-4 py-3 font-medium">Invoice number</th><th scope="col" className="px-4 py-3 font-medium">Bill date</th><th scope="col" className="px-4 py-3 text-right font-medium">Amount</th><th scope="col" className="px-4 py-3 font-medium">Status</th><th scope="col" className="px-4 py-3 text-right font-medium">Action</th></tr></thead>
                  <tbody className="divide-y divide-border">{bills.slice(0, 5).map((bill) => (
                    <tr key={bill.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 font-mono text-xs font-medium text-[#16455a]">{bill.trackingRef}</td>
                      <td className="px-4 py-3">{bill.vendorInvoiceNo}</td>
                      <td className="px-4 py-3 whitespace-nowrap">{formatDate(bill.billDate)}</td>
                      <td className="px-4 py-3 text-right tabular-nums whitespace-nowrap">{formatMoney(bill.amount, bill.currency)}</td>
                      <td className="px-4 py-3"><StatusBadge status={bill.status} /></td>
                      <td className="px-4 py-3 text-right"><Button asChild variant="ghost" size="sm"><Link href={`/vendor/bills/${bill.id}`}>View details</Link></Button></td>
                    </tr>
                  ))}</tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
