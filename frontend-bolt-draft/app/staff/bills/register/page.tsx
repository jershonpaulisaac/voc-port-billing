'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { StaffShell } from '@/components/layout/staff-shell';
import { PageHeader } from '@/components/layout/page-header';
import { billService, masterDataService, vendorService } from '@/lib/api/services';
import type { Department, Vendor } from '@/types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { toast } from 'sonner';
import { Loader2, RotateCcw, CircleCheck, AlertCircle, Info } from 'lucide-react';
import type { Bill } from '@/types';
import { DEMO_MODE } from '@/config/app';
import { PermissionGuard } from '@/components/auth/account-guard';

interface FormState {
  vendorId: string;
  vendorInvoiceNo: string;
  departmentId: string;
  billDate: string;
  amount: string;
  currency: Bill['currency'];
  description: string;
}

const initial: FormState = {
  vendorId: '',
  vendorInvoiceNo: '',
  departmentId: '',
  billDate: '',
  amount: '',
  currency: 'INR',
  description: '',
};

export default function RegisterBillPage() {
  return <PermissionGuard
  permission="bills.register"
  allowedRoles={["DAK_STAFF"]}
  allowedUnitCodes={["UNIT-DAK"]}
><RegisterBillForm /></PermissionGuard>;
}

function RegisterBillForm() {
  const router = useRouter();
  const [form, setForm] = useState<FormState>(initial);
  const [errors, setErrors] = useState<Partial<Record<keyof FormState, string>>>({});
  const [saving, setSaving] = useState(false);
  const [vendors, setVendors] = useState<Vendor[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [masterDataLoading, setMasterDataLoading] = useState(true);
  const [masterDataError, setMasterDataError] = useState<string | null>(null);
  const [registered, setRegistered] = useState<{ ref: string; id: string } | null>(null);

  useEffect(() => {
    let cancelled = false;
    Promise.all([vendorService.list(), masterDataService.departments()])
      .then(([loadedVendors, loadedDepartments]) => {
        if (!cancelled) {
          setVendors(loadedVendors);
          setDepartments(loadedDepartments);
        }
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          setMasterDataError(error instanceof Error ? error.message : 'Could not load vendors and departments.');
        }
      })
      .finally(() => {
        if (!cancelled) setMasterDataLoading(false);
      });
    return () => { cancelled = true; };
  }, []);

  function set<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((f) => ({ ...f, [key]: value }));
    setErrors((e) => ({ ...e, [key]: undefined }));
  }

  function validate(): boolean {
    const e: Partial<Record<keyof FormState, string>> = {};
    if (masterDataLoading || masterDataError || !vendors.some((vendor) => vendor.active) || departments.length === 0) {
      setMasterDataError(masterDataError ?? 'Active vendors and departments must be available before registration.');
      return false;
    }
    if (!form.vendorId) e.vendorId = 'Select the vendor this bill belongs to.';
    if (!form.vendorInvoiceNo.trim()) e.vendorInvoiceNo = 'Vendor invoice number is required.';
    if (!form.departmentId) e.departmentId = 'Select the responsible department.';
    if (!form.billDate) e.billDate = 'Bill date is required.';
    else if (new Date(form.billDate) > new Date()) e.billDate = 'Bill date cannot be in the future.';
    const amt = Number(form.amount);
    if (!form.amount.trim()) e.amount = 'Bill amount is required.';
    else if (Number.isNaN(amt) || amt <= 0) e.amount = 'Enter a valid amount greater than zero.';
    if (!form.description.trim()) e.description = 'A short description is required.';
    setErrors(e);
    return Object.keys(e).length === 0;
  }

  async function onSubmit(ev: React.FormEvent) {
    ev.preventDefault();
    if (!validate()) return;
    setSaving(true);
    try {
      const bill = await billService.create({
        vendorId: form.vendorId,
        vendorInvoiceNo: form.vendorInvoiceNo.trim(),
        departmentId: form.departmentId,
        billDate: new Date(form.billDate).toISOString(),
        amount: Number(form.amount),
        currency: form.currency,
        description: form.description.trim(),
      });
      if (DEMO_MODE) {
        setRegistered({ ref: bill.trackingRef, id: String(bill.id) });
        toast.info('Saved locally (demo mode)', { description: 'This registration was not sent to the server.' });
      } else {
        setRegistered({ ref: bill.trackingRef, id: String(bill.id) });
        toast.success('Bill registered', { description: `Tracking reference ${bill.trackingRef} was issued by the backend.` });
      }
    } catch (err) {
      toast.error('Registration failed', { description: err instanceof Error ? err.message : 'The bill could not be registered.' });
    } finally {
      setSaving(false);
    }
  }

  if (registered) {
    return (
      <StaffShell>
        <div className="mx-auto max-w-lg py-10 text-center">
          <CircleCheck className="mx-auto h-12 w-12 text-brand-teal" />
          <h1 className="mt-4 text-xl font-semibold text-foreground">Bill recorded</h1>
          {DEMO_MODE ? (
            <p className="mt-2 text-sm text-muted-foreground">
              Demo mode: this record exists only in this browser session. The tracking reference below is a sample, not a server-issued number.
            </p>
          ) : (
            <p className="mt-2 text-sm text-muted-foreground">
              The backend issued tracking reference <span className="font-mono font-medium text-foreground">{registered.ref}</span>.
            </p>
          )}
          <p className="mt-4 font-mono text-lg font-semibold text-brand-deep">{registered.ref}</p>
          <div className="mt-6 flex justify-center gap-3">
            <Button onClick={() => router.push(`/staff/bills/${registered.id}`)}>Open bill</Button>
            <Button variant="outline" onClick={() => { setForm(initial); setRegistered(null); }}>
              Register another
            </Button>
          </div>
        </div>
      </StaffShell>
    );
  }

  return (
    <StaffShell>
      <div className="max-w-3xl space-y-5">
        <PageHeader title="Register Bill" description="New bills enter the workflow at the DAK unit. The tracking reference is generated by the backend on submission." />
        {DEMO_MODE ? (
          <div className="flex items-start gap-2 rounded-md border border-amber-200 bg-amber-50 px-3 py-2.5 text-xs text-amber-800">
            <Info className="mt-0.5 h-4 w-4 shrink-0" />
            Demo mode: submissions are stored locally in this browser only and are not sent to any server.
          </div>
        ) : null}
        {masterDataLoading ? <p className="text-sm text-muted-foreground">Loading vendors and departments…</p> : null}
        {masterDataError ? <p role="alert" className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-800">{masterDataError}</p> : null}
        {!masterDataLoading && !masterDataError && (!vendors.some((vendor) => vendor.active) || departments.length === 0) ? <p role="alert" className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">No active {vendors.some((vendor) => vendor.active) ? 'departments' : 'vendors'} are available.</p> : null}
        <form onSubmit={onSubmit} noValidate className="space-y-5 rounded-lg border border-border bg-white p-5 shadow-sm sm:p-6">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Vendor" required error={errors.vendorId} className="sm:col-span-2">
              <Select value={form.vendorId || undefined} onValueChange={(v) => set('vendorId', v)}>
                <SelectTrigger aria-label="Vendor"><SelectValue placeholder="Select vendor" /></SelectTrigger>
                <SelectContent>
                  {vendors.filter((v) => v.active).map((v) => (
                    <SelectItem key={v.id} value={String(v.id)}>{v.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field label="Vendor invoice number" required error={errors.vendorInvoiceNo}>
              <Input value={form.vendorInvoiceNo} onChange={(e) => set('vendorInvoiceNo', e.target.value)} placeholder="e.g. SML/25-26/112" />
            </Field>
            <Field label="Responsible department" required error={errors.departmentId}>
              <Select value={form.departmentId || undefined} onValueChange={(v) => set('departmentId', v)}>
                <SelectTrigger aria-label="Department"><SelectValue placeholder="Select department" /></SelectTrigger>
                <SelectContent>
                  {departments.map((d) => <SelectItem key={d.id} value={String(d.id)}>{d.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </Field>
            <Field label="Bill date" required error={errors.billDate}>
              <Input type="date" value={form.billDate} onChange={(e) => set('billDate', e.target.value)} max={new Date().toISOString().slice(0, 10)} />
            </Field>
            <div className="grid grid-cols-[1fr_110px] gap-3">
              <Field label="Bill amount" required error={errors.amount}>
                <Input type="number" min="0" step="0.01" value={form.amount} onChange={(e) => set('amount', e.target.value)} placeholder="0.00" />
              </Field>
              <Field label="Currency">
                <Select value={form.currency} onValueChange={(v) => set('currency', v as Bill['currency'])}>
                  <SelectTrigger aria-label="Currency"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="INR">INR</SelectItem>
                    <SelectItem value="USD">USD</SelectItem>
                    <SelectItem value="EUR">EUR</SelectItem>
                  </SelectContent>
                </Select>
              </Field>
            </div>
            <Field label="Description" required error={errors.description} className="sm:col-span-2">
              <Textarea rows={3} value={form.description} onChange={(e) => set('description', e.target.value)} placeholder="What work or supply does this bill cover?" />
            </Field>
          </div>
          <div className="flex flex-wrap gap-3 border-t border-border pt-4">
            <Button type="submit" disabled={saving || masterDataLoading || !!masterDataError || !vendors.some((vendor) => vendor.active) || departments.length === 0}>
              {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
              {saving ? 'Registering…' : 'Register bill'}
            </Button>
            <Button type="button" variant="outline" onClick={() => { setForm(initial); setErrors({}); }}>
              <RotateCcw className="mr-2 h-4 w-4" /> Reset
            </Button>
          </div>
        </form>
      </div>
    </StaffShell>
  );
}

function Field({
  label, required, error, children, className,
}: {
  label: string; required?: boolean; error?: string; children: React.ReactNode; className?: string;
}) {
  return (
    <div className={`space-y-1.5 ${className ?? ''}`}>
      <Label>
        {label} {required ? <span className="text-destructive">*</span> : <span className="text-muted-foreground">(optional)</span>}
      </Label>
      {children}
      {error ? (
        <p className="flex items-center gap-1 text-xs text-destructive"><AlertCircle className="h-3 w-3" /> {error}</p>
      ) : null}
    </div>
  );
}
