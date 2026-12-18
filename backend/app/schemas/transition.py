
from pydantic import BaseModel, ConfigDict, Field


class TransitionCreate(BaseModel):
    source_unit_id: int = Field(gt=0)
    target_unit_id: int = Field(gt=0)
    source_status: str = Field(min_length=1, max_length=50)
    target_status: str = Field(min_length=1, max_length=50)
    requires_remark: bool = False


class TransitionStatusUpdate(BaseModel):
    is_active: bool


class TransitionResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    source_unit_id: int
    target_unit_id: int
    source_status: str
    target_status: str
    is_active: bool
    requires_remark: bool
