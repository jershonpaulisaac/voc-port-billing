import type { Bill, Department, Vendor, WorkflowUnit } from '@/types';

// Clearly labelled sample records for local UI previews only.
export const VENDORS: Vendor[] = [
  { id: 90001, name: 'Demonstration Supplier One', companyCode: 'DEMO-001', active: true, email: null, contactPerson: null, phone: null },
  { id: 90002, name: 'Demonstration Supplier Two', companyCode: 'DEMO-002', active: true, email: null, contactPerson: null, phone: null },
];
export const DEPARTMENTS: Department[] = [
  'Admin', 'Mechanical & Electrical', 'Traffic', 'Civil', 'Finance', 'Medical', 'Marine', 'Vigilance',
].map((name, index) => ({ id: 91001 + index, name }));
export const WORKFLOW_UNITS: WorkflowUnit[] = [];
export const BILLS: Bill[] = [];
