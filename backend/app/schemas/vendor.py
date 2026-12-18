
from pydantic import BaseModel, ConfigDict, Field, EmailStr


class VendorCreate(BaseModel):
    company_code: str = Field(min_length=2, max_length=50)
    company_name: str = Field(min_length=2, max_length=200)
    contact_person: str | None = Field(default=None, max_length=150)
    email: EmailStr | None = None
    phone: str | None = Field(default=None, max_length=20)
    password: str = Field(min_length=8, max_length=128)


class VendorResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    company_code: str
    company_name: str
    contact_person: str | None
    email: str | None
    phone: str | None
    is_active: bool


class VendorStatusUpdate(BaseModel):
    is_active: bool
