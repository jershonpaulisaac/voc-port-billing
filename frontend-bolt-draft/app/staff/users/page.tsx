
'use client';

import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  Eye,
  EyeOff,
  Loader2,
  Plus,
  Search,
  Shield,
  UserCog,
  Users,
  Workflow,
} from 'lucide-react';
import { PermissionGuard } from '@/components/auth/account-guard';
import { PageHeader, EmptyState } from '@/components/layout/page-header';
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
import {
  staffService,
  workflowService,
  type StaffDirectoryEntry,
  type StaffRole,
  type StaffUnitAssignment,
} from '@/lib/api/services';
import { getSession, type StaffProfile } from '@/lib/auth/session';
import type { WorkflowUnit } from '@/types';

const PAGE_SIZE = 20;

type CreateValues = {
  employeeCode: string;
  fullName: string;
  username: string;
  email: string;
  password: string;
};

const EMPTY_FORM: CreateValues = {
  employeeCode: '',
  fullName: '',
  username: '',
  email: '',
  password: '',
};

export default function StaffUsersPage() {
  return (
    <PermissionGuard permission="users.manage">
      <StaffManagement />
    </PermissionGuard>
  );
}

function StaffManagement() {
  const [staff, setStaff] = useState<StaffDirectoryEntry[]>([]);
  const [roles, setRoles] = useState<StaffRole[]>([]);
  const [units, setUnits] = useState<WorkflowUnit[]>([]);

  const [searchDraft, setSearchDraft] = useState('');
  const [search, setSearch] = useState('');
  const [offset, setOffset] = useState(0);
  const [hasNext, setHasNext] = useState(false);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [metadataError, setMetadataError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [currentStaffId, setCurrentStaffId] = useState<number | null>(null);

  const [createOpen, setCreateOpen] = useState(false);
  const [createValues, setCreateValues] = useState<CreateValues>(EMPTY_FORM);
  const [createRoleIds, setCreateRoleIds] = useState<number[]>([]);
  const [createUnitId, setCreateUnitId] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [roleEditor, setRoleEditor] = useState<StaffDirectoryEntry | null>(null);
  const [editedRoleIds, setEditedRoleIds] = useState<number[]>([]);
  const [editedUnitId, setEditedUnitId] = useState('');
  const [roleError, setRoleError] = useState<string | null>(null);
  const [roleSaving, setRoleSaving] = useState(false);

  const [unitEditor, setUnitEditor] = useState<StaffDirectoryEntry | null>(null);
  const [unitAssignments, setUnitAssignments] = useState<StaffUnitAssignment[]>([]);
  const [unitId, setUnitId] = useState('');
  const [unitLoading, setUnitLoading] = useState(false);
  const [unitError, setUnitError] = useState<string | null>(null);
  const [unitSaving, setUnitSaving] = useState(false);

  const [deactivateTarget, setDeactivateTarget] =
    useState<StaffDirectoryEntry | null>(null);
  const [statusSavingId, setStatusSavingId] = useState<number | null>(null);

  const loadDirectory = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const records = await staffService.list(search, offset, PAGE_SIZE + 1);

      setHasNext(records.length > PAGE_SIZE);
      setStaff(records.slice(0, PAGE_SIZE));
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : 'Could not load staff accounts.',
      );
      setStaff([]);
      setHasNext(false);
    } finally {
      setLoading(false);
    }
  }, [search, offset]);

  useEffect(() => {
    const session = getSession();

    if (session?.accountType === 'staff') {
      setCurrentStaffId((session.profile as StaffProfile).id);
    }

    void loadDirectory();
  }, [loadDirectory]);

  useEffect(() => {
    void Promise.all([staffService.roles(), workflowService.units()])
      .then(([availableRoles, availableUnits]) => {
        setRoles(availableRoles);
        setUnits(availableUnits.filter((unit) => unit.active));
      })
      .catch((cause: unknown) => {
        setMetadataError(
          cause instanceof Error
            ? cause.message
            : 'Could not load roles or workflow units.',
        );
      });
  }, []);

  const pageNumber = offset / PAGE_SIZE + 1;

  // Department Staff select one normal department. DAK and Cash assignments are automatic.
  const availableUnitOptions = useMemo(
    () =>
      units.filter(
        (unit) => unit.key.startsWith('UNIT-DEP-'),
      ),
    [units],
  );
  const createRoleCode = roles.find((role) => role.id === createRoleIds[0])?.code;
  const editedRoleCode = roles.find((role) => role.id === editedRoleIds[0])?.code;

  function searchStaff(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setOffset(0);
    setSearch(searchDraft.trim());
  }

  async function createAccount(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setCreateError(null);

    const values = createValues;

    if (
      values.employeeCode.trim().length < 2 ||
      values.fullName.trim().length < 2 ||
      values.username.trim().length < 3
    ) {
      setCreateError(
        'Employee code and name must contain at least 2 characters; username must contain at least 3.',
      );
      return;
    }

    if (
      values.email.trim() &&
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email.trim())
    ) {
      setCreateError('Enter a valid email address or leave the field blank.');
      return;
    }

    if (values.password.length < 8 || values.password.length > 128) {
      setCreateError('Password must be between 8 and 128 characters.');
      return;
    }

    if (createRoleIds.length !== 1) {
      setCreateError('Select exactly one staff role.');
      return;
    }
    if (createRoleCode === 'DEPARTMENT_STAFF' && !createUnitId) {
      setCreateError('Select one normal department for Department Staff.');
      return;
    }

    setSaving(true);

    try {
      await staffService.create({
        employeeCode: values.employeeCode.trim(),
        fullName: values.fullName.trim(),
        username: values.username.trim(),
        email: values.email.trim() || null,
        password: values.password,
        roleIds: createRoleIds,
        workflowUnitId: createRoleCode === 'DEPARTMENT_STAFF' ? Number(createUnitId) : undefined,
      });

      setCreateOpen(false);
      setCreateValues(EMPTY_FORM);
      setCreateRoleIds([]);
      setCreateUnitId('');
      setShowPassword(false);
      setSuccess('Staff account created.');

      await loadDirectory();
    } catch (cause) {
      setCreateError(
        cause instanceof Error
          ? cause.message
          : 'Could not create the staff account.',
      );
    } finally {
      setSaving(false);
    }
  }

  async function saveRoles() {
    if (!roleEditor || editedRoleIds.length !== 1) {
      setRoleError('Exactly one role must be assigned.');
      return;
    }
    if (editedRoleCode === 'DEPARTMENT_STAFF' && !editedUnitId) {
      setRoleError('Select one normal department for Department Staff.');
      return;
    }

    setRoleSaving(true);
    setRoleError(null);

    try {
      await staffService.updateRoles(
        roleEditor.id,
        editedRoleIds,
        editedRoleCode === 'DEPARTMENT_STAFF' ? Number(editedUnitId) : undefined,
      );

      setRoleEditor(null);
      setSuccess(`Role updated for ${roleEditor.fullName}.`);

      await loadDirectory();
    } catch (cause) {
      setRoleError(
        cause instanceof Error
          ? cause.message
          : 'Could not update the staff role.',
      );
    } finally {
      setRoleSaving(false);
    }
  }

  async function openUnits(member: StaffDirectoryEntry) {
    setUnitEditor(member);
    setUnitLoading(true);
    setUnitError(null);
    setUnitId('');

    try {
      setUnitAssignments(await staffService.units(member.id));
    } catch (cause) {
      setUnitError(
        cause instanceof Error
          ? cause.message
          : 'Could not load department assignments.',
      );
      setUnitAssignments([]);
    } finally {
      setUnitLoading(false);
    }
  }

  async function saveUnit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!unitEditor || !unitId) {
      return;
    }

    setUnitSaving(true);
    setUnitError(null);

    try {
      await staffService.assignUnit(unitEditor.id, Number(unitId));

      setUnitAssignments(await staffService.units(unitEditor.id));
      setUnitId('');
      setSuccess('Department assignment updated.');

      await loadDirectory();
    } catch (cause) {
      setUnitError(
        cause instanceof Error
          ? cause.message
          : 'Could not update the department assignment.',
      );
    } finally {
      setUnitSaving(false);
    }
  }

  async function setStatus(member: StaffDirectoryEntry, isActive: boolean) {
    if (!isActive) {
      setDeactivateTarget(member);
      return;
    }

    await updateStatus(member, true);
  }

  async function updateStatus(
    member: StaffDirectoryEntry,
    isActive: boolean,
  ) {
    setStatusSavingId(member.id);
    setError(null);

    try {
      await staffService.setActive(member.id, isActive);

      setDeactivateTarget(null);
      setSuccess(
        `${member.fullName} is now ${isActive ? 'active' : 'inactive'}.`,
      );

      await loadDirectory();
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : 'Could not update the account status.',
      );
    } finally {
      setStatusSavingId(null);
    }
  }

  return (
    <StaffShell>
      <div className="space-y-6">
        <PageHeader
          title="Staff management"
          description="Manage staff accounts, roles and department assignments."
        >
          <Button
            type="button"
            onClick={() => {
              setCreateError(null);
              setCreateOpen(true);
            }}
            disabled={roles.length === 0}
          >
            <Plus className="mr-2 h-4 w-4" aria-hidden="true" />
            Create staff account
          </Button>
        </PageHeader>

        {success ? (
          <div
            role="status"
            className="flex items-start justify-between gap-3 rounded-md border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"
          >
            <span>{success}</span>
            <button
              type="button"
              onClick={() => setSuccess(null)}
              className="font-medium underline underline-offset-2"
            >
              Dismiss
            </button>
          </div>
        ) : null}

        {metadataError ? (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-md border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
          >
            <AlertCircle
              className="mt-0.5 h-4 w-4 shrink-0"
              aria-hidden="true"
            />
            {metadataError}
          </div>
        ) : null}

        {error ? (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-md border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
          >
            <AlertCircle
              className="mt-0.5 h-4 w-4 shrink-0"
              aria-hidden="true"
            />
            {error}
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="ml-auto"
              onClick={() => void loadDirectory()}
            >
              Retry
            </Button>
          </div>
        ) : null}

        <form
          onSubmit={searchStaff}
          className="flex flex-col gap-3 rounded-lg border border-border bg-white p-4 shadow-sm sm:flex-row sm:items-end"
        >
          <div className="flex-1 space-y-1.5">
            <Label htmlFor="staff-search">Search staff</Label>
            <Input
              id="staff-search"
              placeholder="Employee code, name or username"
              value={searchDraft}
              onChange={(event) => setSearchDraft(event.target.value)}
            />
          </div>
          <Button type="submit" variant="outline">
            <Search className="mr-2 h-4 w-4" aria-hidden="true" />
            Search
          </Button>
        </form>

        {loading ? (
          <div className="space-y-3 rounded-lg border border-border bg-white p-4">
            {Array.from({ length: 5 }).map((_, index) => (
              <Skeleton key={index} className="h-24" />
            ))}
          </div>
        ) : staff.length === 0 ? (
          <EmptyState
            icon={Users}
            title={search ? 'No staff found' : 'No staff accounts'}
            description={
              search
                ? 'Try another employee code, name or username.'
                : 'Staff accounts returned by the API will appear here.'
            }
          />
        ) : (
          <section className="space-y-3" aria-label="Staff directory">
            {staff.map((member) => (
              <article
                key={member.id}
                className="rounded-lg border border-border bg-white p-4 shadow-sm sm:p-5"
              >
                <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-sm font-semibold text-foreground">
                        {member.fullName}
                      </h2>
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[11px] font-medium ${
                          member.isActive
                            ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                            : 'border-slate-200 bg-slate-100 text-slate-700'
                        }`}
                      >
                        {member.isActive ? 'Active' : 'Inactive'}
                      </span>
                    </div>

                    <dl className="mt-3 grid gap-x-6 gap-y-2 text-xs sm:grid-cols-2 xl:grid-cols-4">
                      <div>
                        <dt className="text-muted-foreground">Employee code</dt>
                        <dd className="mt-0.5 font-medium">
                          {member.employeeCode}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-muted-foreground">Username</dt>
                        <dd className="mt-0.5 font-medium">
                          {member.username}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-muted-foreground">Email</dt>
                        <dd className="mt-0.5 break-all font-medium">
                          {member.email || 'Not provided'}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-muted-foreground">Role</dt>
                        <dd className="mt-0.5 flex flex-wrap gap-1">
                          {member.roles.length ? (
                            member.roles.map((role) => (
                              <span
                                key={role.id}
                                className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-medium"
                              >
                                {role.name}
                              </span>
                            ))
                          ) : (
                            <span className="font-medium">None</span>
                          )}
                        </dd>
                      </div>
                    </dl>

                    <div className="mt-3">
                      <p className="text-xs text-muted-foreground">
                        Assigned workflow unit
                      </p>
                      <div className="mt-1 flex flex-wrap gap-1.5">
                        {member.assignedUnits.length ? (
                          member.assignedUnits.map((unit) => (
                            <span
                              key={unit.id}
                              className="inline-flex items-center gap-1 rounded border border-blue-100 bg-blue-50 px-2 py-1 text-xs text-blue-900"
                            >
                              <Workflow
                                className="h-3 w-3"
                                aria-hidden="true"
                              />
                              {unit.unitName}
                            </span>
                          ))
                        ) : (
                          <span className="text-xs text-slate-600">
                            No units assigned
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2 lg:justify-end">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setRoleEditor(member);
                        setEditedRoleIds(
                          member.roles.map((role) => role.id).slice(0, 1),
                        );
                        const currentDepartmentAssignment = member.assignedUnits.find((assignment) =>
                          units.some((unit) => unit.id === assignment.workflowUnitId && unit.key.startsWith('UNIT-DEP-')),
                        );
                        setEditedUnitId(currentDepartmentAssignment ? String(currentDepartmentAssignment.workflowUnitId) : '');
                        setRoleError(null);
                      }}
                    >
                      <Shield
                        className="mr-1.5 h-3.5 w-3.5"
                        aria-hidden="true"
                      />
                      Edit role
                    </Button>

                    {member.roles.some(
                      (role) => role.code === 'DEPARTMENT_STAFF',
                    ) ? (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => void openUnits(member)}
                      >
                        <Workflow
                          className="mr-1.5 h-3.5 w-3.5"
                          aria-hidden="true"
                        />
                        Assign department
                      </Button>
                    ) : null}

                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={
                        statusSavingId === member.id ||
                        (member.id === currentStaffId && member.isActive)
                      }
                      title={
                        member.id === currentStaffId && member.isActive
                          ? 'You cannot deactivate your own account.'
                          : undefined
                      }
                      onClick={() => void setStatus(member, !member.isActive)}
                    >
                      {statusSavingId === member.id ? (
                        <Loader2
                          className="mr-1.5 h-3.5 w-3.5 animate-spin"
                          aria-hidden="true"
                        />
                      ) : (
                        <UserCog
                          className="mr-1.5 h-3.5 w-3.5"
                          aria-hidden="true"
                        />
                      )}
                      {member.isActive ? 'Deactivate' : 'Activate'}
                    </Button>
                  </div>
                </div>
              </article>
            ))}

            <div className="flex items-center justify-between rounded-lg border border-border bg-white px-4 py-3 text-xs text-muted-foreground">
              <span>Page {pageNumber}</span>
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={offset === 0 || loading}
                  onClick={() =>
                    setOffset((value) => Math.max(0, value - PAGE_SIZE))
                  }
                >
                  Previous
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={!hasNext || loading}
                  onClick={() => setOffset((value) => value + PAGE_SIZE)}
                >
                  Next
                </Button>
              </div>
            </div>
          </section>
        )}

        {/* Create staff account */}
        <Dialog
          open={createOpen}
          onOpenChange={(open) => {
            setCreateOpen(open);
            if (!open) {
              setCreateError(null);
              setShowPassword(false);
              setCreateValues(EMPTY_FORM);
              setCreateRoleIds([]);
            }
          }}
        >
          <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
            <DialogHeader>
              <DialogTitle>Create staff account</DialogTitle>
              <DialogDescription>
                Create an account with exactly one role. Department assignment
                can be configured separately for Department Staff.
              </DialogDescription>
            </DialogHeader>

            <form onSubmit={createAccount} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="new-employee-code">Employee code</Label>
                  <Input
                    id="new-employee-code"
                    value={createValues.employeeCode}
                    onChange={(event) =>
                      setCreateValues({
                        ...createValues,
                        employeeCode: event.target.value,
                      })
                    }
                    autoComplete="off"
                    required
                    minLength={2}
                    maxLength={50}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="new-full-name">Full name</Label>
                  <Input
                    id="new-full-name"
                    value={createValues.fullName}
                    onChange={(event) =>
                      setCreateValues({
                        ...createValues,
                        fullName: event.target.value,
                      })
                    }
                    autoComplete="name"
                    required
                    minLength={2}
                    maxLength={150}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="new-username">Username</Label>
                  <Input
                    id="new-username"
                    value={createValues.username}
                    onChange={(event) =>
                      setCreateValues({
                        ...createValues,
                        username: event.target.value,
                      })
                    }
                    autoComplete="username"
                    required
                    minLength={3}
                    maxLength={100}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="new-email">
                    Email{' '}
                    <span className="font-normal text-muted-foreground">
                      (optional)
                    </span>
                  </Label>
                  <Input
                    id="new-email"
                    type="email"
                    value={createValues.email}
                    onChange={(event) =>
                      setCreateValues({
                        ...createValues,
                        email: event.target.value,
                      })
                    }
                    autoComplete="email"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="new-password">Temporary password</Label>
                <div className="relative">
                  <Input
                    id="new-password"
                    type={showPassword ? 'text' : 'password'}
                    value={createValues.password}
                    onChange={(event) =>
                      setCreateValues({
                        ...createValues,
                        password: event.target.value,
                      })
                    }
                    autoComplete="new-password"
                    required
                    minLength={8}
                    maxLength={128}
                    className="pr-11"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((value) => !value)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    aria-pressed={showPassword}
                    className="absolute inset-y-0 right-0 flex w-10 items-center justify-center text-slate-500 hover:text-slate-900"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Eye className="h-4 w-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
                <p className="text-xs text-muted-foreground">
                  8–128 characters. Password is sent only to the API and is not
                  stored in the browser after submission.
                </p>
              </div>

              <fieldset className="space-y-2">
                <legend className="text-sm font-medium">Staff role</legend>
                <div className="grid gap-2 sm:grid-cols-2">
                  {roles.map((role) => (
                    <label
                      key={role.id}
                      className="flex cursor-pointer items-start gap-2 rounded-md border border-border p-2.5 text-sm"
                    >
                      <input
                        type="radio"
                        name="staff-role"
                        checked={createRoleIds[0] === role.id}
                        onChange={() => {
                          setCreateRoleIds([role.id]);
                          if (role.code !== 'DEPARTMENT_STAFF') setCreateUnitId('');
                        }}
                        className="mt-1"
                      />
                      <span>
                        <span className="block font-medium">{role.name}</span>
                        <span className="block text-xs text-muted-foreground">
                          {role.code}
                        </span>
                      </span>
                    </label>
                  ))}
                </div>
              </fieldset>

              {createRoleCode === 'DEPARTMENT_STAFF' ? (
                <div className="space-y-1.5">
                  <Label htmlFor="create-department-unit">Department workflow unit</Label>
                  <select id="create-department-unit" value={createUnitId} onChange={(event) => setCreateUnitId(event.target.value)} className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm">
                    <option value="">Select one department</option>
                    {availableUnitOptions.map((unit) => <option key={unit.id} value={unit.id}>{unit.name}</option>)}
                  </select>
                </div>
              ) : null}

              {createError ? (
                <p
                  role="alert"
                  className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-800"
                >
                  {createError}
                </p>
              ) : null}

              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setCreateOpen(false)}
                  disabled={saving}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={saving || roles.length === 0}
                >
                  {saving ? (
                    <Loader2
                      className="mr-2 h-4 w-4 animate-spin"
                      aria-hidden="true"
                    />
                  ) : null}
                  Create account
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>

        {/* Edit staff role */}
        <Dialog
          open={roleEditor !== null}
          onOpenChange={(open) => {
            if (!open) setRoleEditor(null);
          }}
        >
          <DialogContent className="sm:max-w-lg">
            <DialogHeader>
              <DialogTitle>Edit staff role</DialogTitle>
              <DialogDescription>
                {roleEditor?.fullName}. Each staff account has exactly one
                role.
              </DialogDescription>
            </DialogHeader>

            <fieldset className="space-y-2">
              <legend className="text-sm font-medium">Staff role</legend>
              {roles.map((role) => (
                <label
                  key={role.id}
                  className="flex cursor-pointer items-start gap-2 rounded-md border border-border p-2.5 text-sm"
                >
                  <input
                    type="radio"
                    name="edit-staff-role"
                    checked={editedRoleIds[0] === role.id}
                    onChange={() => {
                      setEditedRoleIds([role.id]);
                      if (role.code === 'DEPARTMENT_STAFF' && !editedUnitId) {
                        const existing = roleEditor?.assignedUnits.find((assignment) =>
                          units.some((unit) => unit.id === assignment.workflowUnitId && unit.key.startsWith('UNIT-DEP-')),
                        );
                        if (existing) setEditedUnitId(String(existing.workflowUnitId));
                      } else if (role.code !== 'DEPARTMENT_STAFF') {
                        setEditedUnitId('');
                      }
                    }}
                    className="mt-1"
                  />
                  <span>
                    <span className="block font-medium">{role.name}</span>
                    <span className="block text-xs text-muted-foreground">
                      {role.code}
                      {role.description ? ` · ${role.description}` : ''}
                    </span>
                  </span>
                </label>
              ))}
            </fieldset>

            {editedRoleCode === 'DEPARTMENT_STAFF' ? (
              <div className="space-y-1.5">
                <Label htmlFor="edit-department-unit">Department workflow unit</Label>
                <select id="edit-department-unit" value={editedUnitId} onChange={(event) => setEditedUnitId(event.target.value)} className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm">
                  <option value="">Select one department</option>
                  {availableUnitOptions.map((unit) => <option key={unit.id} value={unit.id}>{unit.name}</option>)}
                </select>
              </div>
            ) : null}

            {roleError ? (
              <p
                role="alert"
                className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-800"
              >
                {roleError}
              </p>
            ) : null}

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setRoleEditor(null)}
                disabled={roleSaving}
              >
                Cancel
              </Button>
              <Button
                type="button"
                onClick={() => void saveRoles()}
                disabled={roleSaving || editedRoleIds.length !== 1}
              >
                {roleSaving ? (
                  <Loader2
                    className="mr-2 h-4 w-4 animate-spin"
                    aria-hidden="true"
                  />
                ) : null}
                Save role
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Department assignment */}
        <Dialog
          open={unitEditor !== null}
          onOpenChange={(open) => {
            if (!open) setUnitEditor(null);
          }}
        >
          <DialogContent className="sm:max-w-lg">
            <DialogHeader>
              <DialogTitle>Department assignment</DialogTitle>
              <DialogDescription>
                {unitEditor?.fullName}. Assign this Department Staff account to
                one normal department. A new selection replaces the
                previous assignment.
              </DialogDescription>
            </DialogHeader>

            {unitLoading ? (
              <p className="text-sm text-muted-foreground" aria-live="polite">
                Loading assignment…
              </p>
            ) : (
              <>
                <div>
                  <h3 className="text-sm font-medium">Current assignment</h3>
                  {unitAssignments.length ? (
                    <ul className="mt-2 space-y-1.5">
                      {unitAssignments.map((assignment) => (
                        <li
                          key={assignment.id}
                          className="rounded border border-border px-3 py-2 text-sm"
                        >
                          {assignment.unitName}
                          <span className="ml-2 text-xs text-muted-foreground">
                            {new Date(
                              assignment.assignedAt,
                            ).toLocaleDateString()}
                          </span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="mt-2 text-sm text-muted-foreground">
                      No department assigned.
                    </p>
                  )}
                </div>

                <form
                  onSubmit={saveUnit}
                  className="space-y-3 border-t border-border pt-4"
                >
                  <div className="space-y-1.5">
                    <Label htmlFor="workflow-unit">
                      Select department
                    </Label>
                    <select
                      id="workflow-unit"
                      value={unitId}
                      onChange={(event) => setUnitId(event.target.value)}
                      className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <option value="">Select a department</option>
                      {availableUnitOptions.map((unit) => (
                        <option key={unit.id} value={unit.id}>
                          {unit.name} ({unit.key})
                        </option>
                      ))}
                    </select>
                  </div>

                  {availableUnitOptions.length === 0 ? (
                    <p className="text-xs text-muted-foreground">
                      No active departments or DAK team are available.
                    </p>
                  ) : null}

                  {unitError ? (
                    <p
                      role="alert"
                      className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-800"
                    >
                      {unitError}
                    </p>
                  ) : null}

                  <DialogFooter>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setUnitEditor(null)}
                      disabled={unitSaving}
                    >
                      Close
                    </Button>
                    <Button
                      type="submit"
                      disabled={!unitId || unitSaving || unitLoading}
                    >
                      {unitSaving ? (
                        <Loader2
                          className="mr-2 h-4 w-4 animate-spin"
                          aria-hidden="true"
                        />
                      ) : null}
                      Save assignment
                    </Button>
                  </DialogFooter>
                </form>
              </>
            )}
          </DialogContent>
        </Dialog>

        {/* Deactivate account confirmation */}
        <Dialog
          open={deactivateTarget !== null}
          onOpenChange={(open) => {
            if (!open) setDeactivateTarget(null);
          }}
        >
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>Deactivate staff account?</DialogTitle>
              <DialogDescription>
                {deactivateTarget?.fullName} will no longer be able to sign in.
                Existing bill and assignment records will remain.
              </DialogDescription>
            </DialogHeader>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setDeactivateTarget(null)}
                disabled={statusSavingId !== null}
              >
                Cancel
              </Button>
              <Button
                type="button"
                variant="destructive"
                onClick={() =>
                  deactivateTarget &&
                  void updateStatus(deactivateTarget, false)
                }
                disabled={statusSavingId !== null}
              >
                {statusSavingId === deactivateTarget?.id ? (
                  <Loader2
                    className="mr-2 h-4 w-4 animate-spin"
                    aria-hidden="true"
                  />
                ) : null}
                Deactivate account
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </StaffShell>
  );
}
