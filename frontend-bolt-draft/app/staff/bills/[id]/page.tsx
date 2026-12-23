'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { StaffShell } from '@/components/layout/staff-shell';
import { PageHeader, EmptyState } from '@/components/layout/page-header';
import { StatusBadge } from '@/components/bills/status-badge';
import { StageTracker } from '@/components/tracking/stage-tracker';
import { TrackingTimeline } from '@/components/tracking/tracking-timeline';
import { FileUpload } from '@/components/bills/file-upload';
import { billService, masterDataService, workflowService } from '@/lib/api/services';
import { formatMoney, formatDate, formatDateTime, formatFileSize } from '@/lib/format';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import type { Attachment, Bill, Department, TrackingEvent, WorkflowUnit } from '@/types';
import { ArrowLeft, FileText, Download } from 'lucide-react';
import { toast } from 'sonner';

export default function BillDetailPage() {
  const params = useParams<{ id: string }>();
  const billId = params?.id as string;
  const [bill, setBill] = useState<Bill | null>(null);
  const [events, setEvents] = useState<TrackingEvent[] | null>(null);
  const [attachments, setAttachments] = useState<Attachment[] | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [units, setUnits] = useState<WorkflowUnit[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [transitions, setTransitions] = useState<Awaited<ReturnType<typeof workflowService.availableForBill>>>([]);
  const [actionAuthorized, setActionAuthorized] = useState(false);
  const [selectedTransition, setSelectedTransition] = useState('');
  const [vendorRemark, setVendorRemark] = useState('');
  const [internalRemark, setInternalRemark] = useState('');
  const [trackingSaving, setTrackingSaving] = useState(false);
  const [trackingError, setTrackingError] = useState<string | null>(null);
  const [downloadingId, setDownloadingId] = useState<number | null>(null);

  const load = useCallback(async () => {
    try {
      const [b, evts, atts, loadedUnits, loadedDepartments] = await Promise.all([
        billService.get(billId),
        billService.events(billId),
        billService.attachments(billId).list(),
        workflowService.units(), masterDataService.departments(),
      ]);
      setBill(b);
      setEvents(evts);
      setAttachments(atts);
      setUnits(loadedUnits);
      setDepartments(loadedDepartments);
      try {
        setTransitions(await workflowService.availableForBill(billId));
        setActionAuthorized(true);
      } catch {
        setTransitions([]);
        setActionAuthorized(false);
      }
    } catch {
      setNotFound(true);
    }
  }, [billId]);

  useEffect(() => { load(); }, [load]);

  if (notFound) {
    return (
      <StaffShell>
        <div className="space-y-5">
          <Button asChild variant="ghost" size="sm"><Link href="/staff/bills"><ArrowLeft className="mr-2 h-4 w-4" />Back to bills</Link></Button>
          <EmptyState title="Bill not found" description="This bill may not exist in the current data source." />
        </div>
      </StaffShell>
    );
  }

  if (!bill) {
    return (
      <StaffShell>
        <div className="space-y-4">
          <Skeleton className="h-8 w-64" />
          <Skeleton className="h-40" />
          <Skeleton className="h-64" />
        </div>
      </StaffShell>
    );
  }

  const department = departments.find((d) => d.id === bill.departmentId);
  const visitedUnits = Array.from(new Set(events?.map((e) => e.toUnit) ?? []));

  return (
    <StaffShell>
      <div className="space-y-6">
        <Button asChild variant="ghost" size="sm" className="-ml-2">
          <Link href="/staff/bills"><ArrowLeft className="mr-2 h-4 w-4" />Back to bills</Link>
        </Button>

        <PageHeader
          title={bill.trackingRef}
          description={bill.description ?? undefined}
        >
          <StatusBadge status={bill.status} className="text-sm" />
        </PageHeader>

        {transitions.length > 0 ? (
          <section className="rounded-lg border border-border bg-white p-5 shadow-sm">
            <h2 className="text-sm font-semibold text-foreground">Update or forward bill</h2>
            <p className="mt-1 text-xs text-muted-foreground">Only configured transitions available to your assigned workflow unit are listed.</p>
            <div className="mt-4 grid gap-3 sm:grid-cols-2 sm:items-end lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)_auto]">
              <label className="space-y-1.5 text-sm">
                <span className="font-medium">Permitted destination and status</span>
                <select className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" value={selectedTransition} onChange={(event) => setSelectedTransition(event.target.value)}>
                  <option value="">Select transition</option>
                  {transitions.map((transition) => {
                    const target = units.find((unit) => unit.id === transition.target_unit_id);
                    return <option key={transition.id} value={String(transition.id)}>{target?.name ?? `Workflow unit ${transition.target_unit_id}`} → {transition.target_status}</option>;
                  })}
                </select>
              </label>
              <label className="space-y-1.5 text-sm">
                <span className="font-medium">Vendor-visible remark</span>
                <input className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" value={vendorRemark} onChange={(event) => setVendorRemark(event.target.value)} maxLength={1000} />
              </label>
              <label className="space-y-1.5 text-sm">
                <span className="font-medium">Internal remark</span>
                <input className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" value={internalRemark} onChange={(event) => setInternalRemark(event.target.value)} maxLength={1000} />
              </label>
              <Button disabled={!selectedTransition || trackingSaving} onClick={async () => {
                const transition = transitions.find((item) => String(item.id) === selectedTransition);
                if (!transition) return;
                if (transition.requires_remark && !vendorRemark.trim() && !internalRemark.trim()) { setTrackingError('A remark is required for this transition.'); return; }
                setTrackingSaving(true);
                setTrackingError(null);
                try {
                  await billService.updateTracking(bill.id, { newWorkflowUnitId: transition.target_unit_id, newStatus: transition.target_status, vendorVisibleRemark: vendorRemark.trim() || null, internalRemark: internalRemark.trim() || null });
                  toast.success('Bill tracking updated');
                  setVendorRemark('');
                  setInternalRemark('');
                  setSelectedTransition('');
                  await load();
                } catch (error) {
                  setTrackingError(error instanceof Error ? error.message : 'Tracking update failed.');
                } finally {
                  setTrackingSaving(false);
                }
              }}>{trackingSaving ? 'Updating…' : 'Update tracking'}</Button>
            </div>
            {trackingError ? <p role="alert" className="mt-3 text-sm text-rose-700">{trackingError}</p> : null}
          </section>
        ) : null}

        <section className="rounded-lg border border-border bg-white p-5 shadow-sm">
          <h2 className="text-sm font-semibold text-foreground">Progress</h2>
          <div className="mt-4">
            <StageTracker currentUnit={String(bill.currentUnit)} status={bill.status} visitedUnits={visitedUnits.map(String)} units={units.map((unit) => ({ ...unit, key: String(unit.id) }))} />
          </div>
        </section>

        <div className="grid gap-6 lg:grid-cols-2">
          <section className="rounded-lg border border-border bg-white p-5 shadow-sm">
            <h2 className="text-sm font-semibold text-foreground">Bill information</h2>
            <dl className="mt-4 grid grid-cols-2 gap-x-6 gap-y-3 text-sm">
              <dt className="text-muted-foreground">Vendor</dt><dd>Vendor ID {bill.vendorId}</dd>
              <dt className="text-muted-foreground">Vendor invoice no.</dt><dd className="font-mono text-xs">{bill.vendorInvoiceNo}</dd>
              <dt className="text-muted-foreground">Department</dt><dd>{department?.name ?? `Department ${bill.departmentId}`}</dd>
              <dt className="text-muted-foreground">Bill date</dt><dd>{formatDate(bill.billDate)}</dd>
              <dt className="text-muted-foreground">Amount</dt><dd className="font-medium tabular-nums">{formatMoney(bill.amount, bill.currency)}</dd>
              <dt className="text-muted-foreground">Registered on</dt><dd>{formatDateTime(bill.registeredOn)}</dd>
              <dt className="text-muted-foreground">Registered by</dt><dd>Staff ID {bill.registeredBy}</dd>
              <dt className="text-muted-foreground">Last updated</dt><dd>{bill.lastUpdated ? formatDateTime(bill.lastUpdated) : 'Not provided'}</dd>
            </dl>
          </section>
          <section className="rounded-lg border border-border bg-white p-5 shadow-sm">
            <h2 className="text-sm font-semibold text-foreground">Attachments</h2>
            <div className="mt-4">
              {actionAuthorized ? <FileUpload billId={String(bill.id)} onUploaded={load} /> : <p className="text-sm text-muted-foreground">Upload is available to staff assigned to the bill’s current workflow unit.</p>}
            </div>
            <ul className="mt-4 divide-y divide-border">
              {(attachments ?? []).map((a) => (
                <li key={a.id} className="flex items-center gap-3 py-2.5">
                  <FileText className="h-4 w-4 shrink-0 text-muted-foreground" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{a.filename}</p>
                    <p className="text-xs text-muted-foreground">
                      {a.fileType.toUpperCase()} · {formatFileSize(a.sizeBytes)} · {formatDate(a.uploadedOn)}
                    </p>
                  </div>
                  <Button variant="ghost" size="sm" disabled={downloadingId === a.id} onClick={async () => {
                    setDownloadingId(a.id);
                    try {
                      const blob = await billService.attachments(bill.id).download(a.id);
                      const url = URL.createObjectURL(blob);
                      const anchor = document.createElement('a');
                      anchor.href = url;
                      anchor.download = a.filename;
                      document.body.appendChild(anchor);
                      anchor.click();
                      anchor.remove();
                      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
                    } catch (error) {
                      toast.error('Download failed', { description: error instanceof Error ? error.message : 'The file could not be downloaded.' });
                    } finally {
                      setDownloadingId(null);
                    }
                  }}>
                    {downloadingId === a.id ? 'Downloading…' : <Download className="h-4 w-4" />}
                  </Button>
                </li>
              ))}
              {attachments && attachments.length === 0 ? (
                <li className="py-3 text-sm text-muted-foreground">No attachments yet.</li>
              ) : null}
            </ul>
          </section>
        </div>

        <section className="rounded-lg border border-border bg-white p-5 shadow-sm">
          <h2 className="text-sm font-semibold text-foreground">Tracking history</h2>
          <p className="mt-0.5 text-xs text-muted-foreground">Internal remarks are visible to authorised staff only and are never shown to vendors.</p>
          <div className="mt-4">
            {events ? <TrackingTimeline events={events} showInternal /> : <Skeleton className="h-32" />}
          </div>
        </section>
      </div>
    </StaffShell>
  );
}
