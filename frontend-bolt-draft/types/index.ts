export type BillStatus = 'REGISTERED' | 'IN_PROGRESS' | 'ON_HOLD' | 'PAID' | (string & {});
export type WorkflowUnitKey = string;
export type Bill = {
  id: number; trackingRef: string; vendorInvoiceNo: string; vendorId: number;
  departmentId: number; currentUnit: number; status: BillStatus;
  billDate: string; amount: number; currency: string; description: string | null;
  registeredOn: string; registeredBy: number; lastUpdated: string | null;
};
export type Vendor = { id: number; name: string; active: boolean; companyCode: string; email: string | null; contactPerson: string | null; phone: string | null };
export type Department = { id: number; name: string };
export type WorkflowUnit = { id: number; key: WorkflowUnitKey; name: string; departmentId: number | null; active: boolean; description: string | null };
export type TrackingEvent = {
  id: number; billId: number; fromUnit: number | null; toUnit: number;
  previousStatus: string | null; status: string; eventType: string;
  vendorVisibleRemark: string | null; internalRemark: string | null; actorId: number;
  eventAt: string; actorName: null;
};
export type Attachment = { id: number; billId: number; filename: string; fileType: string; sizeBytes: number; uploadedOn: string; uploadedBy: null };
