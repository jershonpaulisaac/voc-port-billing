'use client';

import { useEffect, useMemo, useState } from 'react';
import { StaffShell } from '@/components/layout/staff-shell';
import { PageHeader, EmptyState } from '@/components/layout/page-header';
import { billService } from '@/lib/api/services';
import { FileUpload, FileIcon } from '@/components/bills/file-upload';
import { formatFileSize, formatDate } from '@/lib/format';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Search, Paperclip } from 'lucide-react';
import type { Attachment, Bill } from '@/types';

export default function AttachmentsPage() {
  const [bills, setBills] = useState<Bill[] | null>(null);
  const [billId, setBillId] = useState<string>('all');
  const [attachments, setAttachments] = useState<Attachment[] | null>(null);
  const [search, setSearch] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [loadingAttachments, setLoadingAttachments] = useState(false);
  const [downloadingId, setDownloadingId] = useState<number | null>(null);

  useEffect(() => {
    billService.list().then(setBills).catch((cause: unknown) => { setBills([]); setError(cause instanceof Error ? cause.message : 'Could not load bills.'); });
  }, []);

  useEffect(() => {
    if (!bills?.length) return;
    const target = billId === 'all' ? bills[0] : bills.find((b) => b.id === Number(billId));
    if (!target) return;
    setAttachments(null);
    setLoadingAttachments(true);
    setError(null);
    billService.attachments(target.id).list().then(setAttachments).catch((cause: unknown) => setError(cause instanceof Error ? cause.message : 'Could not load attachments.')).finally(() => setLoadingAttachments(false));
  }, [bills, billId, reloadKey]);

  const selectedBill = useMemo(() => {
    if (!bills?.length) return null;
    return billId === 'all' ? bills[0] : bills.find((b) => b.id === Number(billId)) ?? bills[0];
  }, [bills, billId]);

  const filtered = (attachments ?? []).filter((a) => a.filename.toLowerCase().includes(search.trim().toLowerCase()));
  async function download(attachment: Attachment) {
    if (!selectedBill) return;
    setDownloadingId(attachment.id);
    setError(null);
    try {
      const blob = await billService.attachments(selectedBill.id).download(attachment.id);
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = attachment.filename;
      anchor.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not download attachment.'); }
    finally { setDownloadingId(null); }
  }

  return (
    <StaffShell>
      <div className="space-y-5">
        <PageHeader title="Attachments" description="Upload and manage supporting documents for any registered bill." />

        <div className="grid gap-3 sm:grid-cols-2">
          <Select value={billId} onValueChange={setBillId}>
            <SelectTrigger aria-label="Select bill"><SelectValue placeholder="Select a bill" /></SelectTrigger>
            <SelectContent>
              {(bills ?? []).map((b) => (
                <SelectItem key={b.id} value={String(b.id)}>{b.trackingRef} – {b.vendorInvoiceNo}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input className="pl-9" placeholder="Search by filename…" value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
        </div>

        {selectedBill ? (
          <FileUpload billId={String(selectedBill.id)} onUploaded={() => setReloadKey((k) => k + 1)} />
        ) : null}

        {!attachments ? (
          <div className="space-y-2">
            {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-14" />)}
          </div>
        ) : filtered.length === 0 ? (
          <EmptyState title="No attachments" description="Upload a PDF, JPG, JPEG or PNG document for this bill." icon={Paperclip} />
        ) : (
          <ul className="divide-y divide-border rounded-lg border border-border bg-white shadow-sm">
            {filtered.map((a) => (
              <li key={a.id} className="flex items-center gap-3 px-4 py-3">
                <FileIcon type={a.fileType} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{a.filename}</p>
                  <p className="text-xs text-muted-foreground">
                    {a.fileType.toUpperCase()} · {formatFileSize(a.sizeBytes)} · uploaded {formatDate(a.uploadedOn)} by {a.uploadedBy}
                  </p>
                </div>
                <span className="hidden rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground sm:inline">
                  {bills?.find((b) => b.id === a.billId)?.trackingRef ?? `Bill ${a.billId}`}
                </span>
                <button type="button" className="text-sm text-brand hover:underline disabled:opacity-50" disabled={downloadingId === a.id} onClick={() => void download(a)}>{downloadingId === a.id ? 'Downloading…' : 'Download'}</button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </StaffShell>
  );
}
