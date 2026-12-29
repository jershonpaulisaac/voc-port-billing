'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { StaffShell } from '@/components/layout/staff-shell';
import { PageHeader, EmptyState } from '@/components/layout/page-header';
import { StatusBadge } from '@/components/bills/status-badge';
import { billService, masterDataService, workflowService } from '@/lib/api/services';
import { formatMoney, formatDate } from '@/lib/format';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { STATUS_LABELS } from '@/config/app';
import { Eye, Search, ChevronLeft, ChevronRight, ArrowUpDown } from 'lucide-react';
import type { Bill, Department, WorkflowUnit } from '@/types';
import { StaffPermissionLink } from '@/components/layout/staff-permission-link';

const PAGE_SIZE = 8;

export default function AllBillsPage() {
  const [bills, setBills] = useState<Bill[] | null>(null);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [units, setUnits] = useState<WorkflowUnit[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [view, setView] = useState<'active' | 'historical'>('active');

  const [search, setSearch] = useState('');
  const [dept, setDept] = useState<string>('all');
  const [unit, setUnit] = useState<string>('all');
  const [status, setStatus] = useState<string>('all');
  const [page, setPage] = useState(1);
  const [sortDesc, setSortDesc] = useState(true);

  useEffect(() => {
    setBills(null);
    setError(null);
    Promise.all([view === 'active' ? billService.listAll() : billService.allHistorical(), masterDataService.departments(), workflowService.units()])
      .then(([b, d, u]) => {
        setBills(b);
        setDepartments(d);
        setUnits(u);
      })
      .catch(() => setError('Could not load bills. The backend may be unavailable.'));
  }, [view]);

  const filtered = useMemo(() => {
    if (!bills) return [];
    const q = search.trim().toLowerCase();
    let out = bills.filter((b) => {
      if (dept !== 'all' && b.departmentId !== Number(dept)) return false;
      if (unit !== 'all' && b.currentUnit !== Number(unit)) return false;
      if (status !== 'all' && b.status !== status) return false;
      if (q) {
        const hay = `${b.trackingRef} ${b.vendorInvoiceNo} ${b.description ?? ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
    out = out.sort((a, b) => (sortDesc ? b.registeredOn.localeCompare(a.registeredOn) : a.registeredOn.localeCompare(b.registeredOn)));
    return out;
  }, [bills, search, dept, unit, status, sortDesc]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const pageRows = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const deptName = (id: number) => departments.find((d) => d.id === id)?.name ?? `Department ${id}`;
  const unitName = (id: number) => units.find((u) => u.id === id)?.name ?? `Workflow unit ${id}`;

  const resetFilters = () => { setSearch(''); setDept('all'); setUnit('all'); setStatus('all'); setPage(1); };

  return (
    <StaffShell>
      <div className="space-y-5">
        <PageHeader title={view === 'active' ? 'Active Bills' : 'Historical Bills'} description={view === 'active' ? 'Bills currently assigned to units visible to your staff account.' : 'Read-only records retained after earlier workflow handling or cancellation.'}>
          <StaffPermissionLink permission="bills.register" allowedRoles={["DAK_STAFF"]} allowedUnitCodes={["UNIT-DAK"]} href="/staff/bills/register">Register Bill</StaffPermissionLink>
        </PageHeader>

        <div className="flex gap-2" role="group" aria-label="Bill view">
          <Button variant={view === 'active' ? 'default' : 'outline'} size="sm" onClick={() => { setView('active'); setPage(1); }}>Active Bills</Button>
          <Button variant={view === 'historical' ? 'default' : 'outline'} size="sm" onClick={() => { setView('historical'); setPage(1); }}>Historical Bills</Button>
        </div>

        <div className="grid gap-3 rounded-lg border border-border bg-white p-4 shadow-sm sm:grid-cols-2 lg:grid-cols-5">
          <div className="relative sm:col-span-2">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              className="pl-9"
              placeholder="Search reference, invoice no. or description…"
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            />
          </div>
          <Select value={dept} onValueChange={(v) => { setDept(v); setPage(1); }}>
            <SelectTrigger><SelectValue placeholder="Department" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All departments</SelectItem>
              {departments.map((d) => <SelectItem key={d.id} value={String(d.id)}>{d.name}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={unit === 'all' ? undefined : unit} onValueChange={(v) => { setUnit(v); setPage(1); }}>
            <SelectTrigger><SelectValue placeholder="Filter by workflow unit" /></SelectTrigger>
            <SelectContent>
              {units.map((u) => <SelectItem key={u.id} value={String(u.id)}>{u.name}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={status} onValueChange={(v) => { setStatus(v); setPage(1); }}>
            <SelectTrigger><SelectValue placeholder="Status" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All statuses</SelectItem>
              {Object.entries(STATUS_LABELS).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>

        {view === 'historical' ? <p className="text-xs text-muted-foreground">Historical bills are read-only. Tracking history and attachments remain available.</p> : null}

        {error ? (
          <div className="rounded-md border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">{error}</div>
        ) : !bills ? (
          <div className="space-y-2 rounded-lg border border-border bg-white p-4 shadow-sm">
            {Array.from({ length: 6 }).map((_, i) => <div key={i} className="h-10 animate-pulse rounded bg-muted" />)}
          </div>
        ) : pageRows.length === 0 ? (
          <EmptyState
            title="No bills match your filters"
            description="Try adjusting the search text or clearing a filter."
            action={<Button variant="outline" size="sm" onClick={resetFilters}>Clear filters</Button>}
          />
        ) : (
          <div className="overflow-hidden rounded-lg border border-border bg-white shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[980px] text-sm">
                <thead>
                  <tr className="border-b border-border bg-muted/60 text-left text-xs uppercase tracking-wide text-muted-foreground">
                    <th className="px-4 py-2.5 font-medium">Tracking Ref</th>
                    <th className="px-4 py-2.5 font-medium">Invoice No.</th>
                    <th className="px-4 py-2.5 font-medium">Vendor</th>
                    <th className="px-4 py-2.5 font-medium">Department</th>
                    <th className="px-4 py-2.5 font-medium">Workflow Unit</th>
                    <th className="px-4 py-2.5 font-medium">Status</th>
                    <th className="px-4 py-2.5 font-medium">
                      <button className="inline-flex items-center gap-1" onClick={() => setSortDesc((s) => !s)}>
                        Bill Date <ArrowUpDown className="h-3 w-3" />
                      </button>
                    </th>
                    <th className="px-4 py-2.5 text-right font-medium">Amount</th>
                    <th className="px-4 py-2.5 text-right font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {pageRows.map((b: Bill) => (
                    <tr key={b.id} className="hover:bg-muted/40">
                      <td className="px-4 py-2.5">
                        <Link href={`/staff/bills/${b.id}`} className="font-mono text-xs font-medium text-brand hover:underline">
                          {b.trackingRef}
                        </Link>
                        <p className="text-[11px] text-muted-foreground">Reg. {formatDate(b.registeredOn)}</p>
                      </td>
                      <td className="px-4 py-2.5 font-mono text-xs">{b.vendorInvoiceNo}</td>
                      <td className="px-4 py-2.5">Vendor ID {b.vendorId}</td>
                      <td className="px-4 py-2.5">{deptName(b.departmentId)}</td>
                      <td className="px-4 py-2.5">{unitName(b.currentUnit)}</td>
                      <td className="px-4 py-2.5"><StatusBadge status={b.status} /></td>
                      <td className="px-4 py-2.5">{formatDate(b.billDate)}</td>
                      <td className="px-4 py-2.5 text-right tabular-nums">{formatMoney(b.amount, b.currency)}</td>
                      <td className="px-4 py-2.5 text-right">
                        <Button asChild variant="ghost" size="sm">
                          <Link href={`/staff/bills/${b.id}`} aria-label={`View ${b.trackingRef}`}>
                            <Eye className="h-4 w-4" />
                          </Link>
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="flex items-center justify-between border-t border-border px-4 py-3 text-sm">
              <p className="text-muted-foreground">
                Showing {pageRows.length} of {filtered.length} bills
              </p>
              <div className="flex items-center gap-2">
                <Button variant="outline" size="sm" disabled={page === 1} onClick={() => setPage((p) => p - 1)}>
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                <span className="text-sm text-muted-foreground">Page {page} of {totalPages}</span>
                <Button variant="outline" size="sm" disabled={page === totalPages} onClick={() => setPage((p) => p + 1)}>
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </div>
        )}
      </div>
    </StaffShell>
  );
}
