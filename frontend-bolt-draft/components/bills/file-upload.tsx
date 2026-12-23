'use client';
import { useRef, useState } from 'react';
import { Paperclip, Upload, FileText, Image as ImageIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { formatFileSize } from '@/lib/format';
import { billService } from '@/lib/api/services';

export function FileUpload({ billId, onUploaded }: { billId: string; onUploaded?: () => void | Promise<void> }) {
  const input = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState('');
  const [uploading, setUploading] = useState(false);
  function choose(candidate?: File) {
    if (!candidate) return;
    if (!['application/pdf','image/jpeg','image/png'].includes(candidate.type)) { setError('Choose a PDF, JPG or PNG file.'); return; }
    if (candidate.size > 10 * 1024 * 1024) { setError('File size cannot exceed 10 MB.'); return; }
    setError(''); setFile(candidate);
  }
  return <div className="rounded-md border border-dashed border-border bg-muted/20 p-4">
    <input ref={input} className="sr-only" type="file" accept=".pdf,.jpg,.jpeg,.png" onChange={(event) => choose(event.target.files?.[0])} />
    <div className="flex flex-wrap items-center gap-3">
      <Button type="button" variant="outline" onClick={() => input.current?.click()}><Paperclip className="mr-2 h-4 w-4"/>Choose file</Button>
      {file ? <span className="text-sm">{file.name} · {formatFileSize(file.size)}</span> : <span className="text-sm text-muted-foreground">Select a file for bill {billId}. Selection does not upload it.</span>}
      {file ? <Button type="button" disabled={uploading} onClick={async () => {
        setUploading(true); setError('');
        try {
          await billService.attachments(billId).upload(file);
          setFile(null);
          if (input.current) input.current.value = '';
          await onUploaded?.();
        } catch (cause) {
          setError(cause instanceof Error ? cause.message : 'Upload failed.');
        } finally { setUploading(false); }
      }}><Upload className="mr-2 h-4 w-4"/>{uploading ? 'Uploading…' : 'Upload file'}</Button> : null}
    </div>{error ? <p role="alert" className="mt-2 text-xs text-destructive">{error}</p> : null}
  </div>;
}
export function FileIcon({ type }: { type: string }) { return type.toLowerCase().includes('image') || ['jpg','jpeg','png'].includes(type.toLowerCase()) ? <ImageIcon className="h-4 w-4 text-muted-foreground"/> : <FileText className="h-4 w-4 text-muted-foreground"/>; }
