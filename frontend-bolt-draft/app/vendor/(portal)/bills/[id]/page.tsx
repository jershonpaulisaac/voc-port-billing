'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { AlertCircle, ArrowLeft, Download, FileText, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { EmptyState, PageHeader } from '@/components/layout/page-header';
import { StatusBadge } from '@/components/bills/status-badge';
import { masterDataService, vendorService, type VendorTrackingEvent } from '@/lib/api/services';
import { formatDate, formatDateTime, formatFileSize, formatMoney } from '@/lib/format';
import type { Attachment, Bill, Department } from '@/types';

export default function VendorBillDetailPage() {
  const params = useParams<{ id: string }>();
  const billId = Number(params.id);
  const validId = Number.isSafeInteger(billId) && billId > 0;
  const [bill, setBill] = useState<Bill | null>(null);
  const [events, setEvents] = useState<VendorTrackingEvent[]>([]);
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [loading, setLoading] = useState(true);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [attachmentLoading, setAttachmentLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [historyError, setHistoryError] = useState<string | null>(null);
  const [attachmentError, setAttachmentError] = useState<string | null>(null);
  const [downloadingId, setDownloadingId] = useState<number | null>(null);

  useEffect(() => {
    let active = true;
    if (!validId) {
      setError('The bill ID is invalid.');
      setLoading(false);
      return;
    }
    setLoading(true);
    void vendorService.myBill(billId)
      .then((result) => { if (active) setBill(result); })
      .catch((cause: unknown) => { if (active) setError(cause instanceof Error ? cause.message : 'Could not load this bill.'); })
      .finally(() => { if (active) setLoading(false); });

    setHistoryLoading(true);
    void vendorService.events(billId)
      .then((result) => { if (active) setEvents(result); })
      .catch((cause: unknown) => { if (active) setHistoryError(cause instanceof Error ? cause.message : 'Could not load vendor-visible tracking history.'); })
      .finally(() => { if (active) setHistoryLoading(false); });
    setAttachmentLoading(true);
    void vendorService.attachments(billId).list()
      .then((result) => { if (active) setAttachments(result); })
      .catch((cause: unknown) => { if (active) setAttachmentError(cause instanceof Error ? cause.message : 'Could not load attachments.'); })
      .finally(() => { if (active) setAttachmentLoading(false); });
    void masterDataService.departments()
      .then((result) => { if (active) setDepartments(result); })
      .catch(() => { if (active) setDepartments([]); });

    return () => { active = false; };
  }, [billId, validId]);

  const departmentName = useMemo(() => {
    if (!bill) return null;
    return departments.find((department) => department.id === bill.departmentId)?.name ?? null;
  }, [bill, departments]);
  const latestEvent = events[events.length - 1];
  const paymentEvent = [...events].reverse().find(
    (event) => event.status === 'PAID' && event.eventType === 'PAYMENT_COMPLETED'
  );

  async function download(attachment: Attachment) {
    setAttachmentError(null);
    setDownloadingId(attachment.id);
    try {
      const blob = await vendorService.attachments(billId).download(attachment.id);
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = attachment.filename;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 0);
    } catch (cause) {
      setAttachmentError(cause instanceof Error ? cause.message : 'Could not download this attachment.');
    } finally {
      setDownloadingId(null);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader title="Bill details" description="Bill information and vendor-visible processing updates.">
        <Button asChild variant="outline"><Link href="/vendor/bills"><ArrowLeft className="mr-2 h-4 w-4" aria-hidden="true" />Back to bills</Link></Button>
      </PageHeader>

      {loading ? <div className="rounded-lg border border-border bg-white p-6 text-sm text-muted-foreground" aria-live="polite">Loading bill details…</div> : error ? (
        <div role="alert" className="flex items-start gap-2 rounded-md border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"><AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />{error}</div>
      ) : bill ? (
        <>
          <section className="rounded-lg border border-border bg-white p-5 shadow-sm sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-4">
              <div><p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Tracking reference</p><h2 className="mt-1 font-mono text-lg font-semibold text-[#16455a]">{bill.trackingRef}</h2></div>
              <StatusBadge status={bill.status} className="text-sm" />
            </div>
            <p className="mt-3 text-sm text-muted-foreground">
              Current location: <span className="font-medium text-foreground">{latestEvent?.workflowUnitName ?? 'Not available'}</span>
            </p>
            <dl className="mt-5 grid gap-x-6 gap-y-5 sm:grid-cols-2 lg:grid-cols-3">
              <div><dt className="text-xs text-muted-foreground">Vendor invoice number</dt><dd className="mt-1 text-sm font-medium">{bill.vendorInvoiceNo}</dd></div>
              <div><dt className="text-xs text-muted-foreground">Bill date</dt><dd className="mt-1 text-sm font-medium">{formatDate(bill.billDate)}</dd></div>
              <div><dt className="text-xs text-muted-foreground">Amount</dt><dd className="mt-1 text-sm font-medium tabular-nums">{formatMoney(bill.amount, bill.currency)}</dd></div>
              <div><dt className="text-xs text-muted-foreground">Department</dt><dd className="mt-1 text-sm font-medium">{departmentName ?? `Department ID ${bill.departmentId}`}</dd></div>
              <div><dt className="text-xs text-muted-foreground">Registered</dt><dd className="mt-1 text-sm font-medium">{formatDateTime(bill.registeredOn)}</dd></div>
              {paymentEvent ? <div><dt className="text-xs text-muted-foreground">Payment completed</dt><dd className="mt-1 text-sm font-medium">{formatDateTime(paymentEvent.eventAt)}</dd></div> : null}
              <div className="sm:col-span-2 lg:col-span-3"><dt className="text-xs text-muted-foreground">Description</dt><dd className="mt-1 whitespace-pre-wrap text-sm">{bill.description?.trim() || 'No description provided.'}</dd></div>
            </dl>
          </section>

          <section className="rounded-lg border border-border bg-white shadow-sm">
            <header className="border-b border-border px-4 py-3"><h2 className="text-sm font-semibold text-foreground">Tracking history</h2><p className="mt-0.5 text-xs text-muted-foreground">Only remarks marked visible to vendors are shown.</p></header>
            <div className="p-4">
              {historyError ? <div role="alert" className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-800">{historyError}</div> : historyLoading ? <p className="text-sm text-muted-foreground" aria-live="polite">Loading tracking history…</p> : events.length === 0 ? <EmptyState title="No tracking events" description="No vendor-visible tracking events were returned for this bill." /> : (
                <ol className="space-y-0">{events.map((event, index) => <li key={event.id} className="relative flex gap-4 pb-6 last:pb-0"><div className="flex w-4 shrink-0 flex-col items-center"><span className={`mt-1 h-3 w-3 rounded-full ring-4 ring-white ${index === events.length - 1 ? 'bg-[#2b6777]' : 'bg-slate-300'}`} />{index < events.length - 1 ? <span className="mt-1 w-px flex-1 bg-slate-200" /> : null}</div><div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><p className="text-sm font-medium">{event.status.replace(/[_-]/g, ' ')}</p><span className="text-xs text-muted-foreground">{formatDateTime(event.eventAt)}</span></div><p className="mt-1 text-xs text-muted-foreground">{event.previousWorkflowUnitName ? `${event.previousWorkflowUnitName} to ` : ''}{event.workflowUnitName ?? 'Workflow unit unavailable'} · {event.eventType.replace(/[_-]/g, ' ')}</p>{event.vendorVisibleRemark ? <p className="mt-2 whitespace-pre-wrap text-sm text-slate-700">{event.vendorVisibleRemark}</p> : null}</div></li>)}</ol>
              )}
            </div>
          </section>

          <section className="rounded-lg border border-border bg-white shadow-sm">
            <header className="border-b border-border px-4 py-3"><h2 className="text-sm font-semibold text-foreground">Attachments</h2></header>
            <div className="p-4">
              {attachmentError ? <div role="alert" className="mb-3 rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-800">{attachmentError}</div> : null}
              {attachmentLoading ? <p className="text-sm text-muted-foreground" aria-live="polite">Loading attachments…</p> : attachments.length === 0 ? <EmptyState title="No attachments" description="There are no attachments available for this bill." /> : <ul className="divide-y divide-border">{attachments.map((attachment) => <li key={attachment.id} className="flex flex-col gap-3 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"><div className="flex min-w-0 items-center gap-3"><FileText className="h-5 w-5 shrink-0 text-[#2b6777]" aria-hidden="true" /><div className="min-w-0"><p className="truncate text-sm font-medium">{attachment.filename}</p><p className="mt-0.5 text-xs text-muted-foreground">{attachment.fileType} · {formatFileSize(attachment.sizeBytes)} · {formatDateTime(attachment.uploadedOn)}</p></div></div><Button type="button" variant="outline" size="sm" disabled={downloadingId === attachment.id} onClick={() => void download(attachment)}>{downloadingId === attachment.id ? <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" aria-hidden="true" /> : <Download className="mr-2 h-3.5 w-3.5" aria-hidden="true" />}{downloadingId === attachment.id ? 'Downloading…' : 'Download'}</Button></li>)}</ul>}
            </div>
          </section>
        </>
      ) : null}
    </div>
  );
}
