'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { AlertCircle, Search, RotateCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { EmptyState, PageHeader } from '@/components/layout/page-header';
import { Skeleton } from '@/components/ui/skeleton';
import { StatusBadge } from '@/components/bills/status-badge';
import { formatDate, formatMoney } from '@/lib/format';
import { vendorService } from '@/lib/api/services';
import type { Bill } from '@/types';

const PAGE_SIZE = 20;

export default function VendorBillsPage() {
  const [bills, setBills] = useState<Bill[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('all');
  const [page, setPage] = useState(0);

  async function loadBills() {
    setError(null);
    setBills(null);
    try {
      setBills(await vendorService.allMyBills());
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not load your bills.');
    }
  }

  useEffect(() => { void loadBills(); }, []);

  const statuses = useMemo(() => Array.from(new Set((bills ?? []).map((bill) => bill.status))).sort(), [bills]);
  const filtered = useMemo(() => (bills ?? []).filter((bill) => {
    const term = query.trim().toLocaleLowerCase();
    const matchesText = !term || bill.trackingRef.toLocaleLowerCase().includes(term) || bill.vendorInvoiceNo.toLocaleLowerCase().includes(term);
    return matchesText && (status === 'all' || bill.status === status);
  }), [bills, query, status]);
  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const visible = filtered.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);

  return (
    <div className="space-y-6">
      <PageHeader title="My bills" description="Search and review bills associated with your vendor account." />

      <section className="rounded-lg border border-border bg-white p-4 shadow-sm" aria-label="Bill filters">
        <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_220px]">
          <div className="space-y-1.5"><Label htmlFor="bill-search">Search bills</Label><div className="relative"><Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" /><Input id="bill-search" className="pl-9" placeholder="Tracking reference or invoice number" value={query} onChange={(event) => { setQuery(event.target.value); setPage(0); }} /></div></div>
          <div className="space-y-1.5"><Label htmlFor="bill-status">Status</Label><select id="bill-status" value={status} onChange={(event) => { setStatus(event.target.value); setPage(0); }} className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"><option value="all">All statuses</option>{statuses.map((item) => <option key={item} value={item}>{item.replace(/[_-]/g, ' ')}</option>)}</select></div>
        </div>
      </section>

      {error ? (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"><span className="flex items-start gap-2"><AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />{error}</span><Button type="button" variant="outline" size="sm" onClick={() => void loadBills()}><RotateCw className="mr-2 h-3.5 w-3.5" aria-hidden="true" />Retry</Button></div>
      ) : bills === null ? (
        <div className="space-y-3 rounded-lg border border-border bg-white p-4">{Array.from({ length: 5 }).map((_, index) => <Skeleton key={index} className="h-12" />)}</div>
      ) : visible.length === 0 ? (
        <EmptyState title={bills.length === 0 ? 'No bills submitted' : 'No bills match these filters'} description={bills.length === 0 ? 'Your registered bills will appear here.' : 'Try a different search term or status.'} />
      ) : (
        <section className="overflow-hidden rounded-lg border border-border bg-white shadow-sm" aria-label="Vendor bills">
          <div className="overflow-x-auto"><table className="w-full min-w-[760px] text-sm">
            <thead className="bg-slate-50 text-left text-xs text-slate-600"><tr><th scope="col" className="px-4 py-3 font-medium">Tracking reference</th><th scope="col" className="px-4 py-3 font-medium">Vendor invoice</th><th scope="col" className="px-4 py-3 font-medium">Bill date</th><th scope="col" className="px-4 py-3 text-right font-medium">Amount</th><th scope="col" className="px-4 py-3 font-medium">Status</th><th scope="col" className="px-4 py-3 text-right font-medium">Details</th></tr></thead>
            <tbody className="divide-y divide-border">{visible.map((bill) => <tr key={bill.id} className="hover:bg-slate-50/70"><td className="px-4 py-3 font-mono text-xs font-medium text-[#16455a]">{bill.trackingRef}</td><td className="px-4 py-3">{bill.vendorInvoiceNo}</td><td className="px-4 py-3 whitespace-nowrap">{formatDate(bill.billDate)}</td><td className="px-4 py-3 text-right tabular-nums whitespace-nowrap">{formatMoney(bill.amount, bill.currency)}</td><td className="px-4 py-3"><StatusBadge status={bill.status} /></td><td className="px-4 py-3 text-right"><Button asChild variant="ghost" size="sm"><Link href={`/vendor/bills/${bill.id}`}>View details</Link></Button></td></tr>)}</tbody>
          </table></div>
          <footer className="flex flex-col gap-3 border-t border-border px-4 py-3 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between"><span>Showing {page * PAGE_SIZE + 1}–{Math.min((page + 1) * PAGE_SIZE, filtered.length)} of {filtered.length} matching bills</span><div className="flex items-center gap-2"><Button type="button" size="sm" variant="outline" disabled={page === 0} onClick={() => setPage((current) => current - 1)}>Previous</Button><span aria-live="polite">Page {page + 1} of {pageCount}</span><Button type="button" size="sm" variant="outline" disabled={page + 1 >= pageCount} onClick={() => setPage((current) => current + 1)}>Next</Button></div></footer>
        </section>
      )}
    </div>
  );
}
