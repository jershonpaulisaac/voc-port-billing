from pydantic import BaseModel, ConfigDict, Field, EmailStr, model_validator


class VendorCreate(BaseModel):
    company_code: str = Field(min_length=2, max_length=50)
    company_name: str = Field(min_length=2, max_length=200)
    contact_person: str | None = Field(default=None, max_length=150)
    email: EmailStr | None = None
    phone: str | None = Field(default=None, max_length=20)
    password: str = Field(min_length=8, max_length=128)


class VendorUpdate(BaseModel):
    company_name: str | None = Field(default=None, min_length=2, max_length=200)
    contact_person: str | None = Field(default=None, max_length=150)
    email: EmailStr | None = None
    phone: str | None = Field(default=None, max_length=20)

    @model_validator(mode="after")
    def validate_update(self):
        if not self.model_fields_set:
            raise ValueError("At least one vendor field must be provided")

        if "company_name" in self.model_fields_set and self.company_name is None:
            raise ValueError("Company name cannot be null")

        return self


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
