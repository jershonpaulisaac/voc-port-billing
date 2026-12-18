
from datetime import datetime
from decimal import Decimal

from pydantic import BaseModel, ConfigDict


class DashboardStatisticsResponse(BaseModel):
    total_bills: int
    at_dak: int
    at_departments: int
    at_finance: int
    at_cash: int
    paid_bills: int
    on_hold: int


class RecentBillResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    tracking_reference: str
    vendor_invoice_number: str
    current_status: str
    amount: Decimal
    currency: str
    registered_at: datetime


class DashboardResponse(BaseModel):
    statistics: DashboardStatisticsResponse
    recent_bills: list[RecentBillResponse]
