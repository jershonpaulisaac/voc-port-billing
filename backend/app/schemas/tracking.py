
from pydantic import BaseModel, Field


class TrackingUpdate(BaseModel):
    new_workflow_unit_id: int = Field(gt=0)
    new_status: str = Field(min_length=1, max_length=50)

    event_type: str = Field(
        default="MOVEMENT",
        min_length=1,
        max_length=50,
    )

    vendor_visible_remark: str | None = Field(
        default=None,
        max_length=1000,
    )

    internal_remark: str | None = Field(
        default=None,
        max_length=1000,
    )

from datetime import datetime
from pydantic import BaseModel, ConfigDict


class VendorTrackingHistoryResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    bill_id: int
    previous_status: str | None
    new_status: str
    event_type: str
    previous_workflow_unit_name: str | None = None
    new_workflow_unit_name: str | None = None
    vendor_visible_remark: str | None
    event_at: datetime


class StaffTrackingHistoryResponse(VendorTrackingHistoryResponse):
    previous_workflow_unit_id: int | None
    new_workflow_unit_id: int
    actor_id: int
    internal_remark: str | None
