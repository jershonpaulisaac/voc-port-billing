'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  Building2,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Plus,
  Search,
  UserRound,
  Users,
  XCircle,
} from 'lucide-react';

import { PermissionGuard } from '@/components/auth/account-guard';
import { PageHeader, EmptyState, StatCard } from '@/components/layout/page-header';
import { StaffShell } from '@/components/layout/staff-shell';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { vendorService } from '@/lib/api/services';
import type { Vendor } from '@/types';

const PAGE_SIZE = 20;

type CreateValues = {
  companyCode: string;
  companyName: string;
  contactPerson: string;
  email: string;
  phone: string;
  password: string;
};

const EMPTY_FORM: CreateValues = {
  companyCode: '',
  companyName: '',
  contactPerson: '',
  email: '',
  phone: '',
  password: '',
};

export default function VendorsPage() {
  return (
    <PermissionGuard permission="vendors.manage">
      <VendorManagement />
    </PermissionGuard>
  );
}

function VendorManagement() {
  const [vendors, setVendors] = useState<Vendor[]>([]);
  const [searchDraft, setSearchDraft] = useState('');
  const [search, setSearch] = useState('');
  const [offset, setOffset] = useState(0);
  const [hasNext, setHasNext] = useState(false);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [createOpen, setCreateOpen] = useState(false);
  const [createValues, setCreateValues] = useState<CreateValues>(EMPTY_FORM);
  const [createError, setCreateError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [editTarget, setEditTarget] = useState<Vendor | null>(null);
  const [editValues, setEditValues] = useState({
    companyName: '',
    contactPerson: '',
    email: '',
    phone: '',
  });
  const [editError, setEditError] = useState<string | null>(null);
  const [editSaving, setEditSaving] = useState(false);

  const [statusTarget, setStatusTarget] = useState<Vendor | null>(null);
  const [statusSavingId, setStatusSavingId] = useState<number | null>(null);

  const loadVendors = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const records = await vendorService.list(search, offset, PAGE_SIZE + 1);
      setHasNext(records.length > PAGE_SIZE);
      setVendors(records.slice(0, PAGE_SIZE));
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : 'Could not load vendors.'
      );
      setVendors([]);
      setHasNext(false);
    } finally {
      setLoading(false);
    }
  }, [search, offset]);

  useEffect(() => {
    void loadVendors();
  }, [loadVendors]);

  const activeCount = vendors.filter((vendor) => vendor.active).length;
  const inactiveCount = vendors.length - activeCount;
  const pageNumber = offset / PAGE_SIZE + 1;

  function searchVendors(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setOffset(0);
    setSearch(searchDraft.trim());
    setSuccess(null);
  }

  function updateCreateValue(field: keyof CreateValues, value: string) {
    setCreateValues((current) => ({ ...current, [field]: value }));
  }

  async function createVendor(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setCreateError(null);
    setSuccess(null);

    const companyCode = createValues.companyCode.trim();
    const companyName = createValues.companyName.trim();
    const contactPerson = createValues.contactPerson.trim();
    const email = createValues.email.trim();
    const phone = createValues.phone.trim();
    const password = createValues.password;

    if (companyCode.length < 2 || companyCode.length > 50) {
      setCreateError('Company code must contain between 2 and 50 characters.');
      return;
    }

    if (companyName.length < 2 || companyName.length > 200) {
      setCreateError('Company name must contain between 2 and 200 characters.');
      return;
    }

    if (password.length < 8 || password.length > 128) {
      setCreateError('Password must contain between 8 and 128 characters.');
      return;
    }

    if (contactPerson.length > 150 || phone.length > 20) {
      setCreateError('Contact person or phone number exceeds the allowed length.');
      return;
    }

    setSaving(true);

    try {
      await vendorService.create({
        companyCode,
        companyName,
        contactPerson: contactPerson || null,
        email: email || null,
        phone: phone || null,
        password,
      });

      setCreateOpen(false);
      setCreateValues(EMPTY_FORM);
      setOffset(0);
      setSearch('');
      setSearchDraft('');
      setSuccess(`Vendor "${companyName}" was created successfully.`);
    } catch (cause) {
      setCreateError(
        cause instanceof Error ? cause.message : 'Could not create vendor.'
      );
    } finally {
      setSaving(false);
    }
  }

  async function saveVendorEdit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!editTarget) return;

    const companyName = editValues.companyName.trim();
    const contactPerson = editValues.contactPerson.trim();
    const email = editValues.email.trim();
    const phone = editValues.phone.trim();

    setEditError(null);

    if (companyName.length < 2 || companyName.length > 200) {
      setEditError('Company name must contain between 2 and 200 characters.');
      return;
    }

    if (contactPerson.length > 150 || phone.length > 20) {
      setEditError('Contact person or phone number exceeds the allowed length.');
      return;
    }

    setEditSaving(true);

    try {
      const updated = await vendorService.update(editTarget.id, {
        companyName,
        contactPerson: contactPerson || null,
        email: email || null,
        phone: phone || null,
      });

      setVendors((current) =>
        current.map((vendor) => vendor.id === updated.id ? updated : vendor)
      );

      setEditTarget(null);
      setSuccess(`Vendor "${updated.name}" was updated successfully.`);
    } catch (cause) {
      setEditError(
        cause instanceof Error ? cause.message : 'Could not update vendor.'
      );
    } finally {
      setEditSaving(false);
    }
  }

  async function changeVendorStatus() {
    if (!statusTarget) return;

    const target = statusTarget;
    setStatusSavingId(target.id);
    setError(null);
    setSuccess(null);

    try {
      await vendorService.setActive(target.id, !target.active);
      setStatusTarget(null);
      setSuccess(
        `${target.name} was ${target.active ? 'deactivated' : 'activated'} successfully.`
      );
      await loadVendors();
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : 'Could not update vendor status.'
      );
    } finally {
      setStatusSavingId(null);
    }
  }

  return (
    <StaffShell>
      <div className="space-y-6">
        <PageHeader
          title="Vendor Management"
          description="Register and manage vendor accounts and their access to the bill tracking portal."
        >
          <Button
            onClick={() => {
              setCreateValues(EMPTY_FORM);
              setCreateError(null);
              setCreateOpen(true);
            }}
          >
            <Plus className="mr-2 h-4 w-4" />
            Add Vendor
          </Button>
        </PageHeader>

        {success && (
          <div className="flex items-start gap-2 rounded-md border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{success}</span>
          </div>
        )}

        {error && (
          <div className="flex items-start gap-2 rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-3">
          <StatCard
            label="Vendors on this page"
            value={vendors.length}
            hint="Records currently displayed"
            tone="primary"
          />
          <StatCard
            label="Active vendors"
            value={activeCount}
            hint="On this page"
            tone="accent"
          />
          <StatCard
            label="Inactive vendors"
            value={inactiveCount}
            hint="On this page"
            tone="warning"
          />
        </div>

        <form
          onSubmit={searchVendors}
          className="flex flex-col gap-2 sm:flex-row"
        >
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={searchDraft}
              onChange={(event) => setSearchDraft(event.target.value)}
              placeholder="Search by company name or company code..."
              className="pl-9"
              aria-label="Search vendors"
            />
          </div>
          <Button type="submit" variant="outline" disabled={loading}>
            Search
          </Button>
          {search && (
            <Button
              type="button"
              variant="ghost"
              onClick={() => {
                setSearchDraft('');
                setSearch('');
                setOffset(0);
              }}
            >
              Clear
            </Button>
          )}
        </form>

        <div className="space-y-3">
          {loading ? (
            Array.from({ length: 4 }).map((_, index) => (
              <div
                key={index}
                className="rounded-lg border border-border bg-white p-5"
              >
                <Skeleton className="h-5 w-48" />
                <Skeleton className="mt-3 h-4 w-32" />
                <Skeleton className="mt-4 h-4 w-full max-w-md" />
              </div>
            ))
          ) : vendors.length === 0 ? (
            <EmptyState
              title={search ? 'No matching vendors found' : 'No vendors registered'}
              description={
                search
                  ? 'Try a different company name or company code.'
                  : 'Register the first vendor to make their account available in the portal.'
              }
              icon={Building2}
              action={
                !search ? (
                  <Button onClick={() => setCreateOpen(true)}>
                    <Plus className="mr-2 h-4 w-4" />
                    Add Vendor
                  </Button>
                ) : undefined
              }
            />
          ) : (
            vendors.map((vendor) => (
              <div
                key={vendor.id}
                className="rounded-lg border border-border bg-white p-4 shadow-sm sm:p-5"
              >
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0 space-y-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <Building2 className="h-5 w-5 shrink-0 text-[#2b6777]" />
                      <h2 className="font-semibold text-foreground">
                        {vendor.name}
                      </h2>
                      <span
                        className={`rounded-full px-2.5 py-1 text-xs font-medium ${
                          vendor.active
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {vendor.active ? 'Active' : 'Inactive'}
                      </span>
                    </div>

                    <p className="text-xs font-medium text-muted-foreground">
                      Company Code: {vendor.companyCode}
                    </p>

                    <div className="grid gap-2 text-sm text-muted-foreground sm:grid-cols-2">
                      {vendor.contactPerson && (
                        <p className="flex items-center gap-2">
                          <UserRound className="h-4 w-4 shrink-0" />
                          {vendor.contactPerson}
                        </p>
                      )}
                      {vendor.email && <p>{vendor.email}</p>}
                      {vendor.phone && <p>{vendor.phone}</p>}
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setEditValues({
                          companyName: vendor.name,
                          contactPerson: vendor.contactPerson ?? '',
                          email: vendor.email ?? '',
                          phone: vendor.phone ?? '',
                        });
                        setEditError(null);
                        setEditTarget(vendor);
                      }}
                      disabled={editSaving}
                    >
                      Edit
                    </Button>

                    <Button
                    variant="outline"
                    size="sm"
                    className={
                      vendor.active
                        ? 'border-red-200 text-red-700 hover:bg-red-50'
                        : 'border-emerald-200 text-emerald-700 hover:bg-emerald-50'
                    }
                    onClick={() => setStatusTarget(vendor)}
                    disabled={statusSavingId === vendor.id}
                  >
                    {statusSavingId === vendor.id ? (
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    ) : vendor.active ? (
                      <XCircle className="mr-2 h-4 w-4" />
                    ) : (
                      <CheckCircle2 className="mr-2 h-4 w-4" />
                    )}
                    {vendor.active ? 'Deactivate' : 'Activate'}
                    </Button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {!loading && vendors.length > 0 && (
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm text-muted-foreground">
              Page {pageNumber}
            </p>
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={offset === 0 || loading}
                onClick={() => setOffset((current) => Math.max(0, current - PAGE_SIZE))}
              >
                <ChevronLeft className="mr-1 h-4 w-4" />
                Previous
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={!hasNext || loading}
                onClick={() => setOffset((current) => current + PAGE_SIZE)}
              >
                Next
                <ChevronRight className="ml-1 h-4 w-4" />
              </Button>
            </div>
          </div>
        )}
      </div>

      <Dialog
        open={createOpen}
        onOpenChange={(open) => {
          if (!saving) {
            setCreateOpen(open);
            if (!open) setCreateError(null);
          }
        }}
      >
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Register New Vendor</DialogTitle>
            <DialogDescription>
              Create a vendor account for access to the bill tracking portal.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={createVendor} className="space-y-4">
            {createError && (
              <div className="flex items-start gap-2 rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{createError}</span>
              </div>
            )}

            <div className="space-y-2">
              <Label htmlFor="vendor-company-code">Company Code *</Label>
              <Input
                id="vendor-company-code"
                value={createValues.companyCode}
                onChange={(event) => updateCreateValue('companyCode', event.target.value)}
                minLength={2}
                maxLength={50}
                required
                disabled={saving}
                placeholder="e.g. VOC-V001"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="vendor-company-name">Company Name *</Label>
              <Input
                id="vendor-company-name"
                value={createValues.companyName}
                onChange={(event) => updateCreateValue('companyName', event.target.value)}
                minLength={2}
                maxLength={200}
                required
                disabled={saving}
                placeholder="Enter registered company name"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="vendor-contact-person">Contact Person</Label>
              <Input
                id="vendor-contact-person"
                value={createValues.contactPerson}
                onChange={(event) => updateCreateValue('contactPerson', event.target.value)}
                maxLength={150}
                disabled={saving}
                placeholder="Enter contact person"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="vendor-email">Email</Label>
              <Input
                id="vendor-email"
                type="email"
                value={createValues.email}
                onChange={(event) => updateCreateValue('email', event.target.value)}
                disabled={saving}
                placeholder="company@example.com"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="vendor-phone">Phone</Label>
              <Input
                id="vendor-phone"
                type="tel"
                value={createValues.phone}
                onChange={(event) => updateCreateValue('phone', event.target.value)}
                maxLength={20}
                disabled={saving}
                placeholder="Enter phone number"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="vendor-password">Initial Password *</Label>
              <Input
                id="vendor-password"
                type="password"
                value={createValues.password}
                onChange={(event) => updateCreateValue('password', event.target.value)}
                minLength={8}
                maxLength={128}
                required
                disabled={saving}
                autoComplete="new-password"
                placeholder="Minimum 8 characters"
              />
              <p className="text-xs text-muted-foreground">
                Share the initial password securely with the vendor.
              </p>
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                disabled={saving}
                onClick={() => setCreateOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Create Vendor
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog
        open={editTarget !== null}
        onOpenChange={(open) => {
          if (!open && !editSaving) {
            setEditTarget(null);
            setEditError(null);
          }
        }}
      >
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Edit Vendor</DialogTitle>
            <DialogDescription>
              Update the vendor&apos;s company and contact information. Company code
              and login credentials cannot be changed here.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={saveVendorEdit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="edit-company-name">Company Name</Label>
              <Input
                id="edit-company-name"
                value={editValues.companyName}
                onChange={(event) =>
                  setEditValues((current) => ({
                    ...current,
                    companyName: event.target.value,
                  }))
                }
                maxLength={200}
                required
                disabled={editSaving}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="edit-contact-person">Contact Person</Label>
              <Input
                id="edit-contact-person"
                value={editValues.contactPerson}
                onChange={(event) =>
                  setEditValues((current) => ({
                    ...current,
                    contactPerson: event.target.value,
                  }))
                }
                maxLength={150}
                disabled={editSaving}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="edit-email">Email</Label>
              <Input
                id="edit-email"
                type="email"
                value={editValues.email}
                onChange={(event) =>
                  setEditValues((current) => ({
                    ...current,
                    email: event.target.value,
                  }))
                }
                disabled={editSaving}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="edit-phone">Phone</Label>
              <Input
                id="edit-phone"
                value={editValues.phone}
                onChange={(event) =>
                  setEditValues((current) => ({
                    ...current,
                    phone: event.target.value,
                  }))
                }
                maxLength={20}
                disabled={editSaving}
              />
            </div>

            {editError && (
              <p className="text-sm text-red-600" role="alert">
                {editError}
              </p>
            )}

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                disabled={editSaving}
                onClick={() => setEditTarget(null)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={editSaving}>
                {editSaving && (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                )}
                Save Changes
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog
        open={statusTarget !== null}
        onOpenChange={(open) => {
          if (!open && statusSavingId === null) setStatusTarget(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {statusTarget?.active ? 'Deactivate Vendor?' : 'Activate Vendor?'}
            </DialogTitle>
            <DialogDescription>
              {statusTarget?.active
                ? `This will prevent ${statusTarget.name} from logging in to the vendor portal. Existing bill records will remain unchanged.`
                : `This will allow ${statusTarget?.name} to log in to the vendor portal again.`}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={statusSavingId !== null}
              onClick={() => setStatusTarget(null)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant={statusTarget?.active ? 'destructive' : 'default'}
              disabled={statusSavingId !== null}
              onClick={() => void changeVendorStatus()}
            >
              {statusSavingId !== null && (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              )}
              Confirm
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </StaffShell>
  );
}
