import { apiRequest } from '@/lib/api/client';
import { API_BASE_URL } from '@/config/app';
import { clearSession, getAccessToken, getSession, setSession, type StaffProfile, type VendorProfile, type AuthSession } from '@/lib/auth/session';
import type { Attachment, Bill, Department, TrackingEvent, Vendor, WorkflowUnit } from '@/types';

type TokenResponse = { access_token: string; token_type: string; account_type: 'staff' | 'vendor' };
type BillDto = { id: number; tracking_reference: string; vendor_invoice_number: string; vendor_id: number; department_id: number; current_workflow_unit_id: number; current_status: string; bill_date: string; amount: number | string; currency: string; description: string | null; registered_at: string; created_by: number };
type VendorDto = { id: number; company_code: string; company_name: string; contact_person: string | null; email: string | null; phone: string | null; is_active: boolean };
type DepartmentDto = { id: number; code: string; name: string; is_active: boolean };
type WorkflowUnitDto = { id: number; code: string; name: string; department_id: number | null; is_active: boolean };
type TrackingDto = { id: number; bill_id: number; previous_status: string | null; new_status: string; event_type: string; vendor_visible_remark: string | null; event_at: string; previous_workflow_unit_id: number | null; new_workflow_unit_id: number; actor_id: number; internal_remark: string | null };
type AttachmentDto = { id: number; bill_id: number; original_filename: string; content_type: string; file_size: number; uploaded_at: string };
type DashboardDto = { statistics: { total_bills: number; at_dak: number; at_departments: number; at_finance: number; at_cash: number; paid_bills: number; on_hold: number }; recent_bills: Array<{ id: number; tracking_reference: string; vendor_invoice_number: string; current_status: string; amount: number | string; currency: string; registered_at: string }> };
type TrackingUpdateResponse = { message: string; bill_id: number; tracking_event_id: number; new_workflow_unit_id: number; new_status: string; event_type: string; event_at: string };
type TransitionDto = { id: number; source_unit_id: number; target_unit_id: number; source_status: string; target_status: string; is_active: boolean; requires_remark: boolean };
type VendorTrackingDto = { id: number; bill_id: number; previous_status: string | null; new_status: string; event_type: string; previous_workflow_unit_name: string | null; new_workflow_unit_name: string | null; vendor_visible_remark: string | null; event_at: string };
export type VendorTrackingEvent = { id: number; billId: number; previousStatus: string | null; status: string; eventType: string; previousWorkflowUnitName: string | null; workflowUnitName: string | null; vendorVisibleRemark: string | null; eventAt: string };
export type StaffRole = { id: number; code: string; name: string; description: string | null };
export type StaffRoleSummary = { id: number; code: string; name: string };
export type StaffUnitAssignment = { id: number; workflowUnitId: number; unitName: string; assignedAt: string };
export type StaffDirectoryEntry = { id: number; employeeCode: string; fullName: string; username: string; email: string | null; isActive: boolean; roles: StaffRoleSummary[]; assignedUnits: StaffUnitAssignment[] };
export type StaffAccountInput = { employeeCode: string; fullName: string; username: string; email: string | null; password: string; roleIds: number[]; workflowUnitId?: number };

const authToken = (): string | undefined => getAccessToken() ?? undefined;

const idNumber = (value: number | string): number => {
  const valueAsNumber = typeof value === 'number' ? value : Number(value);
  if (!Number.isSafeInteger(valueAsNumber) || valueAsNumber <= 0) throw new Error('A positive numeric ID is required.');
  return valueAsNumber;
};

const mapBill = (x: BillDto): Bill => ({
  id: x.id,
  trackingRef: x.tracking_reference,
  vendorInvoiceNo: x.vendor_invoice_number,
  vendorId: x.vendor_id,
  departmentId: x.department_id,
  currentUnit: x.current_workflow_unit_id,
  status: x.current_status,
  billDate: x.bill_date,
  amount: Number(x.amount),
  currency: x.currency,
  description: x.description,
  registeredOn: x.registered_at,
  registeredBy: x.created_by,
  lastUpdated: null
});

const mapVendor = (x: VendorDto): Vendor => ({
  id: x.id,
  name: x.company_name,
  active: x.is_active,
  companyCode: x.company_code,
  email: x.email,
  contactPerson: x.contact_person,
  phone: x.phone
});

const mapDepartment = (x: DepartmentDto): Department => ({ id: x.id, name: x.name });

const mapWorkflowUnit = (x: WorkflowUnitDto): WorkflowUnit => ({
  id: x.id,
  key: x.code,
  name: x.name,
  departmentId: x.department_id,
  active: x.is_active,
  description: null
});

const mapTrackingEvent = (x: TrackingDto): TrackingEvent => ({
  id: x.id,
  billId: x.bill_id,
  fromUnit: x.previous_workflow_unit_id,
  toUnit: x.new_workflow_unit_id,
  previousStatus: x.previous_status,
  status: x.new_status,
  eventType: x.event_type,
  vendorVisibleRemark: x.vendor_visible_remark,
  internalRemark: x.internal_remark,
  actorId: x.actor_id,
  actorName: null,
  eventAt: x.event_at
});

const mapAttachment = (x: AttachmentDto): Attachment => ({
  id: x.id,
  billId: x.bill_id,
  filename: x.original_filename,
  fileType: x.content_type,
  sizeBytes: x.file_size,
  uploadedOn: x.uploaded_at,
  uploadedBy: null
});

export const authService = {
  async staffLogin(username: string, password: string): Promise<AuthSession> {
    const tokenResponse = await apiRequest<TokenResponse>('/api/auth/staff/login', {
      method: 'POST',
      body: JSON.stringify({ username, password })
    });

    if (tokenResponse.account_type !== 'staff') throw new Error('The returned account is not a staff account.');

    try {
      const profile = await apiRequest<StaffProfile>('/api/auth/staff/me', { token: tokenResponse.access_token });
      const session: AuthSession = { accessToken: tokenResponse.access_token, accountType: 'staff', profile };
      setSession(session);
      return session;
    } catch (error) {
      throw error;
    }
  },

  async vendorLogin(companyCode: string, password: string): Promise<AuthSession> {
    const tokenResponse = await apiRequest<TokenResponse>('/api/auth/vendor/login', {
      method: 'POST',
      body: JSON.stringify({ company_code: companyCode, password })
    });

    if (tokenResponse.account_type !== 'vendor') throw new Error('The returned account is not a vendor account.');

    const profile = await apiRequest<VendorProfile>('/api/auth/vendor/me', { token: tokenResponse.access_token });
    const session: AuthSession = { accessToken: tokenResponse.access_token, accountType: 'vendor', profile };
    setSession(session);
    return session;
  },

  async verifyCurrentSession(accountType: AuthSession['accountType']): Promise<AuthSession> {
    const session = getSession();

    if (!session || session.accountType !== accountType) {
      throw new Error('The active account type does not match this portal.');
    }

    if (accountType === 'vendor') {
      const profile = await apiRequest<VendorProfile>('/api/auth/vendor/me', { token: session.accessToken });
      const verified: AuthSession = { accessToken: session.accessToken, accountType, profile };
      setSession(verified);
      return verified;
    }

    const profile = await apiRequest<StaffProfile>('/api/auth/staff/me', { token: session.accessToken });
    const verified: AuthSession = { accessToken: session.accessToken, accountType, profile };
    setSession(verified);
    return verified;
  },
};

export const billService = {
  async list(skip = 0, limit = 100): Promise<Bill[]> {
    return (await apiRequest<BillDto[]>(`/api/bills/?skip=${skip}&limit=${limit}`, { token: authToken() })).map(mapBill);
  },

  async listAll(): Promise<Bill[]> {
    const bills: Bill[] = [];
    let skip = 0;
    const limit = 100;
    while (true) {
      const page = await this.list(skip, limit);
      bills.push(...page);
      if (page.length < limit) return bills;
      skip += page.length;
    }
  },

  async historical(skip = 0, limit = 100): Promise<Bill[]> {
    return (await apiRequest<BillDto[]>(`/api/bills/historical?skip=${skip}&limit=${limit}`, { token: authToken() })).map(mapBill);
  },

  async allHistorical(): Promise<Bill[]> {
    const bills: Bill[] = [];
    let skip = 0;
    const limit = 100;
    while (true) {
      const page = await this.historical(skip, limit);
      bills.push(...page);
      if (page.length < limit) return bills;
      skip += page.length;
    }
  },

  async get(id: number | string): Promise<Bill> {
    return mapBill(await apiRequest<BillDto>(`/api/bills/${idNumber(id)}`, { token: authToken() }));
  },

  async create(input: {
    vendorId: number | string;
    vendorInvoiceNo: string;
    departmentId: number | string;
    billDate: string;
    amount: number;
    currency: string;
    description: string | null;
  }): Promise<Bill> {
    return mapBill(await apiRequest<BillDto>('/api/bills/', {
      method: 'POST',
      token: authToken(),
      body: JSON.stringify({
        vendor_id: idNumber(input.vendorId),
        department_id: idNumber(input.departmentId),
        vendor_invoice_number: input.vendorInvoiceNo,
        bill_date: input.billDate.slice(0, 10),
        amount: input.amount,
        currency: input.currency,
        description: input.description
      })
    }));
  },

  async events(id: number | string): Promise<TrackingEvent[]> {
    return (await apiRequest<TrackingDto[]>(`/api/bills/${idNumber(id)}/tracking-history`, { token: authToken() })).map(mapTrackingEvent);
  },

  async updateTracking(id: number, input: {
    newWorkflowUnitId: number;
    newStatus: string;
    eventType?: string;
    vendorVisibleRemark?: string | null;
    internalRemark?: string | null;
  }): Promise<TrackingUpdateResponse> {
    return apiRequest(`/api/bills/${idNumber(id)}/tracking`, {
      method: 'PATCH',
      token: authToken(),
      body: JSON.stringify({
        new_workflow_unit_id: input.newWorkflowUnitId,
        new_status: input.newStatus,
        event_type: input.eventType ?? 'MOVEMENT',
        vendor_visible_remark: input.vendorVisibleRemark ?? null,
        internal_remark: input.internalRemark ?? null
      })
    });
  },

  async cancel(id: number | string, reason: string): Promise<Bill> {
    return mapBill(await apiRequest<BillDto>(`/api/bills/${idNumber(id)}/cancel`, {
      method: 'POST',
      token: authToken(),
      body: JSON.stringify({ reason }),
    }));
  },

  async markPaid(id: number | string): Promise<void> {
    await apiRequest(`/api/bills/${idNumber(id)}/mark-paid`, {
      method: 'POST',
      token: authToken(),
    });
  },

  attachments(id: number | string) {
    const billId = idNumber(id);

    return {
      async list(): Promise<Attachment[]> {
        return (await apiRequest<AttachmentDto[]>(`/api/attachments/bills/${billId}`, { token: authToken() })).map(mapAttachment);
      },

      async upload(file: File): Promise<Attachment> {
        const form = new FormData();
        form.append('file', file);

        return mapAttachment(await apiRequest<AttachmentDto>(`/api/attachments/bills/${billId}`, {
          method: 'POST',
          token: authToken(),
          body: form
        }));
      },

      async download(attachmentId: number): Promise<Blob> {
        const response = await fetch(`${API_BASE_URL}/api/attachments/bills/${billId}/${idNumber(attachmentId)}/download`, {
          headers: authToken() ? { Authorization: `Bearer ${authToken()}` } : {},
          cache: 'no-store'
        });

        if (!response.ok) throw new Error(`Attachment download failed (${response.status}).`);
        return response.blob();
      },
    };
  },
};

export const vendorService = {
  async list(search = '', skip = 0, limit = 100): Promise<Vendor[]> {
    if (!Number.isSafeInteger(skip) || skip < 0 || !Number.isSafeInteger(limit) || limit < 1 || limit > 100) {
      throw new Error('Vendor pagination values are invalid.');
    }

    const params = new URLSearchParams({
      skip: String(skip),
      limit: String(limit)
    });

    if (search.trim()) params.set('search', search.trim());

    const records = await apiRequest<VendorDto[]>(`/api/vendors/?${params.toString()}`, {
      token: authToken()
    });

    return records.map(mapVendor);
  },

  async create(input: {
    companyCode: string;
    companyName: string;
    contactPerson: string | null;
    email: string | null;
    phone: string | null;
    password: string;
  }): Promise<Vendor> {
    const record = await apiRequest<VendorDto>('/api/vendors/', {
      method: 'POST',
      token: authToken(),
      body: JSON.stringify({
        company_code: input.companyCode,
        company_name: input.companyName,
        contact_person: input.contactPerson,
        email: input.email,
        phone: input.phone,
        password: input.password
      })
    });

    return mapVendor(record);
  },

  async update(vendorId: number | string, input: {
    companyName: string;
    contactPerson: string | null;
    email: string | null;
    phone: string | null;
  }): Promise<Vendor> {
    const record = await apiRequest<VendorDto>(`/api/vendors/${idNumber(vendorId)}`, {
      method: 'PATCH',
      token: authToken(),
      body: JSON.stringify({
        company_name: input.companyName.trim(),
        contact_person: input.contactPerson,
        email: input.email,
        phone: input.phone
      })
    });

    return mapVendor(record);
  },

  async setActive(vendorId: number | string, isActive: boolean): Promise<Vendor> {
    const record = await apiRequest<VendorDto>(`/api/vendors/${idNumber(vendorId)}/status`, {
      method: 'PATCH',
      token: authToken(),
      body: JSON.stringify({ is_active: isActive })
    });

    return mapVendor(record);
  },

  async myBills(skip = 0, limit = 100): Promise<Bill[]> {
    if (!Number.isSafeInteger(skip) || skip < 0 || !Number.isSafeInteger(limit) || limit < 1 || limit > 100) {
      throw new Error('Vendor bill pagination values are invalid.');
    }

    return (await apiRequest<BillDto[]>(`/api/bills/vendor/my?skip=${skip}&limit=${limit}`, {
      token: authToken()
    })).map(mapBill);
  },

  async allMyBills(): Promise<Bill[]> {
    const bills: Bill[] = [];
    let skip = 0;
    const limit = 100;

    while (true) {
      const page = await this.myBills(skip, limit);
      bills.push(...page);

      if (page.length < limit) return bills;
      skip += page.length;
    }
  },

  async myBill(id: number | string): Promise<Bill> {
    return mapBill(await apiRequest<BillDto>(`/api/bills/vendor/my/${idNumber(id)}`, { token: authToken() }));
  },

  async events(id: number | string): Promise<VendorTrackingEvent[]> {
    const events = await apiRequest<VendorTrackingDto[]>(`/api/bills/vendor/my/${idNumber(id)}/tracking-history`, {
      token: authToken()
    });

    return events.map((event) => ({
      id: event.id,
      billId: event.bill_id,
      previousStatus: event.previous_status,
      status: event.new_status,
      eventType: event.event_type,
      previousWorkflowUnitName: event.previous_workflow_unit_name,
      workflowUnitName: event.new_workflow_unit_name,
      vendorVisibleRemark: event.vendor_visible_remark,
      eventAt: event.event_at
    }));
  },

  attachments(id: number | string) {
    const billId = idNumber(id);

    return {
      async list(): Promise<Attachment[]> {
        return (await apiRequest<AttachmentDto[]>(`/api/attachments/vendor/my/bills/${billId}`, {
          token: authToken()
        })).map(mapAttachment);
      },

      async download(attachmentId: number): Promise<Blob> {
        const response = await fetch(`${API_BASE_URL}/api/attachments/vendor/my/bills/${billId}/${idNumber(attachmentId)}/download`, {
          headers: authToken() ? { Authorization: `Bearer ${authToken()}` } : {},
          cache: 'no-store'
        });

        if (response.status === 401 && typeof window !== 'undefined') {
          const accountType = getSession()?.accountType;
          clearSession();
          window.dispatchEvent(new CustomEvent('voc-auth-expired', { detail: { accountType } }));
        }

        if (!response.ok) throw new Error(`Attachment download failed (${response.status}).`);
        return response.blob();
      },
    };
  },
};

export const workflowService = {
  async units(): Promise<WorkflowUnit[]> {
    return (await apiRequest<WorkflowUnitDto[]>('/api/workflow-units/', { token: authToken() })).map(mapWorkflowUnit);
  },

  async transitions(): Promise<TransitionDto[]> {
    return apiRequest('/api/transitions/', { token: authToken() });
  },

  async availableForBill(id: number | string): Promise<TransitionDto[]> {
    return apiRequest(`/api/bills/${idNumber(id)}/available-transitions`, { token: authToken() });
  },
};

export const dashboardService = {
  async stats() {
    const dto = await apiRequest<DashboardDto>('/api/dashboard/', { token: authToken() });

    return {
      total: dto.statistics.total_bills,
      atDak: dto.statistics.at_dak,
      atDepartments: dto.statistics.at_departments,
      atFinance: dto.statistics.at_finance,
      atCash: dto.statistics.at_cash,
      paid: dto.statistics.paid_bills,
      onHold: dto.statistics.on_hold,
      bills: dto.recent_bills.map((x) => ({
        id: x.id,
        trackingRef: x.tracking_reference,
        vendorInvoiceNo: x.vendor_invoice_number,
        status: x.current_status,
        amount: Number(x.amount),
        currency: x.currency,
        registeredOn: x.registered_at
      }))
    };
  },
};

export const masterDataService = {
  async departments(activeOnly = true): Promise<Department[]> {
    const departments = await apiRequest<DepartmentDto[]>(
      `/api/departments/?active_only=${activeOnly}`,
      { token: authToken() }
    );

    return departments.map(mapDepartment);
  },
};

type StaffDto = { id: number; employee_code: string; full_name: string; username: string; email: string | null; is_active: boolean };
type StaffRoleDto = { id: number; code: string; name: string; description: string | null };
type StaffDirectoryDto = StaffDto & {
  roles: Array<{ id: number; code: string; name: string }>;
  assigned_units: Array<{ id: number; workflow_unit_id: number; unit_name: string; assigned_at: string }>;
};
type StaffUnitDto = { id: number; workflow_unit_id: number; unit_name: string; assigned_at: string };

const mapStaff = (dto: StaffDto): Omit<StaffDirectoryEntry, 'roles' | 'assignedUnits'> => ({
  id: dto.id,
  employeeCode: dto.employee_code,
  fullName: dto.full_name,
  username: dto.username,
  email: dto.email,
  isActive: dto.is_active
});

export const staffService = {
  async list(search: string, skip: number, limit: number): Promise<StaffDirectoryEntry[]> {
    const params = new URLSearchParams({ skip: String(skip), limit: String(limit) });

    if (search.trim()) params.set('search', search.trim());

    const records = await apiRequest<StaffDirectoryDto[]>(`/api/staff/?${params.toString()}`, {
      token: authToken()
    });

    return records.map((record) => ({
      ...mapStaff(record),
      roles: record.roles.map((role) => ({ id: role.id, code: role.code, name: role.name })),
      assignedUnits: record.assigned_units.map((unit) => ({
        id: unit.id,
        workflowUnitId: unit.workflow_unit_id,
        unitName: unit.unit_name,
        assignedAt: unit.assigned_at
      }))
    }));
  },

  async roles(): Promise<StaffRole[]> {
    return (await apiRequest<StaffRoleDto[]>('/api/staff/roles', { token: authToken() })).map((role) => ({
      id: role.id,
      code: role.code,
      name: role.name,
      description: role.description
    }));
  },

  async create(input: StaffAccountInput): Promise<Omit<StaffDirectoryEntry, 'roles' | 'assignedUnits'>> {
    const record = await apiRequest<StaffDto>('/api/staff/', {
      method: 'POST',
      token: authToken(),
      body: JSON.stringify({
        employee_code: input.employeeCode,
        full_name: input.fullName,
        username: input.username,
        email: input.email,
        password: input.password,
        role_ids: input.roleIds,
        workflow_unit_id: input.workflowUnitId
      })
    });

    return mapStaff(record);
  },

  async updateRoles(staffId: number, roleIds: number[], workflowUnitId?: number): Promise<Omit<StaffDirectoryEntry, 'roles' | 'assignedUnits'>> {
    const record = await apiRequest<StaffDto>(`/api/staff/${idNumber(staffId)}/roles`, {
      method: 'PATCH',
      token: authToken(),
      body: JSON.stringify({ role_ids: roleIds, workflow_unit_id: workflowUnitId })
    });

    return mapStaff(record);
  },

  async units(staffId: number): Promise<StaffUnitAssignment[]> {
    const records = await apiRequest<StaffUnitDto[]>(`/api/staff/${idNumber(staffId)}/units`, {
      token: authToken()
    });

    return records.map((unit) => ({
      id: unit.id,
      workflowUnitId: unit.workflow_unit_id,
      unitName: unit.unit_name,
      assignedAt: unit.assigned_at
    }));
  },

  async assignUnit(staffId: number, workflowUnitId: number): Promise<void> {
    await apiRequest(`/api/staff/${idNumber(staffId)}/units`, {
      method: 'POST',
      token: authToken(),
      body: JSON.stringify({ workflow_unit_id: idNumber(workflowUnitId) })
    });
  },

  async setActive(staffId: number, isActive: boolean): Promise<Omit<StaffDirectoryEntry, 'roles' | 'assignedUnits'>> {
    const record = await apiRequest<StaffDto>(`/api/staff/${idNumber(staffId)}/status`, {
      method: 'PATCH',
      token: authToken(),
      body: JSON.stringify({ is_active: isActive })
    });

    return mapStaff(record);
  },
};
