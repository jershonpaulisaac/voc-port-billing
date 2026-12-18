
from datetime import date
from decimal import Decimal

from pydantic import BaseModel


class ReportSummary(BaseModel):
    total_bills: int
    registered_bills: int
    in_progress_bills: int
    on_hold_bills: int
    paid_bills: int
    total_bill_amount: Decimal


class DepartmentReport(BaseModel):
    department_id: int
    department_name: str
    total_bills: int
    paid_bills: int
    pending_bills: int


class WorkflowUnitReport(BaseModel):
    workflow_unit_id: int
    workflow_unit_name: str
    total_bills: int


class BillReportFilter(BaseModel):
    from_date: date | None = None
    to_date: date | None = None
