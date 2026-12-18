
from pydantic import BaseModel, ConfigDict, Field, EmailStr


class StaffCreate(BaseModel):
    employee_code: str = Field(min_length=2, max_length=50)
    full_name: str = Field(min_length=2, max_length=150)
    username: str = Field(min_length=3, max_length=100)
    email: EmailStr | None = None
    password: str = Field(min_length=8, max_length=128)
    role_ids: list[int] = Field(min_length=1)


class StaffResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    employee_code: str
    full_name: str
    username: str
    email: str | None
    is_active: bool


class StaffRoleAssignment(BaseModel):
    role_ids: list[int] = Field(min_length=1)


class StaffUnitAssignmentCreate(BaseModel):
    workflow_unit_id: int = Field(gt=0)


class StaffStatusUpdate(BaseModel):
    is_active: bool


class StaffManagementResponse(StaffResponse):
    role_ids: list[int]
