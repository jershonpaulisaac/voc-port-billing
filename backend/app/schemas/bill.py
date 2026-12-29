
from datetime import date, datetime
from decimal import Decimal

from pydantic import BaseModel, ConfigDict, Field


class BillCreate(BaseModel):
    vendor_id: int = Field(gt=0)
    department_id: int = Field(gt=0)

    vendor_invoice_number: str = Field(min_length=1, max_length=100)
    bill_date: date
    amount: Decimal = Field(gt=0, max_digits=18, decimal_places=2)
    currency: str = Field(default="INR", min_length=3, max_length=3)
    description: str | None = Field(default=None, max_length=1000)


class BillCancelRequest(BaseModel):
    reason: str = Field(min_length=1, max_length=1000)


class BillResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    tracking_reference: str
    vendor_invoice_number: str
    vendor_id: int
    department_id: int
    current_workflow_unit_id: int
    current_status: str
    bill_date: date
    amount: Decimal
    currency: str
    description: str | None
    registered_at: datetime
    created_by: int
