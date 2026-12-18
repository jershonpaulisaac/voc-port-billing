
from pydantic import BaseModel, ConfigDict


class WorkflowUnitResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    code: str
    name: str
    department_id: int | None
    is_active: bool
