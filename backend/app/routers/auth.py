
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session
from app.models import StaffUnitAssignment

from app.database import get_db
from app.models import StaffUser, Vendor
from app.schemas.auth import (
    StaffLoginRequest,
    VendorLoginRequest,
    TokenResponse,
)
from app.core.security import verify_password, create_access_token

from app.core.dependencies import (
    get_current_staff,
    get_current_vendor,
)


router = APIRouter(
    prefix="/api/auth",
    tags=["Authentication"]
)


INVALID_CREDENTIALS = "Invalid username/company code or password"


@router.post("/staff/login", response_model=TokenResponse)
def staff_login(
    credentials: StaffLoginRequest,
    db: Session = Depends(get_db)
):
    staff = db.scalar(
        select(StaffUser).where(
            StaffUser.username == credentials.username
        )
    )

    if (
        staff is None
        or not staff.is_active
        or not verify_password(
            credentials.password,
            staff.password_hash
        )
    ):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=INVALID_CREDENTIALS,
            headers={"WWW-Authenticate": "Bearer"}
        )

    token = create_access_token(
        subject=str(staff.id),
        account_type="staff"
    )

    return TokenResponse(
        access_token=token,
        account_type="staff"
    )


@router.post("/vendor/login", response_model=TokenResponse)
def vendor_login(
    credentials: VendorLoginRequest,
    db: Session = Depends(get_db)
):
    vendor = db.scalar(
        select(Vendor).where(
            Vendor.company_code == credentials.company_code
        )
    )

    if (
        vendor is None
        or not vendor.is_active
        or not verify_password(
            credentials.password,
            vendor.password_hash
        )
    ):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=INVALID_CREDENTIALS,
            headers={"WWW-Authenticate": "Bearer"}
        )

    token = create_access_token(
        subject=str(vendor.id),
        account_type="vendor"
    )

    return TokenResponse(
        access_token=token,
        account_type="vendor"
    )
@router.get("/staff/me")
def staff_profile(
    staff: StaffUser = Depends(get_current_staff),
    db: Session = Depends(get_db),
):
    assignments = db.scalars(
        select(StaffUnitAssignment).where(
            StaffUnitAssignment.staff_id == staff.id
        )
    ).all()

    return {
        "id": staff.id,
        "employee_code": staff.employee_code,
        "full_name": staff.full_name,
        "username": staff.username,
        "roles": [role.code for role in staff.roles],
        "permissions": sorted({
            permission.code
            for role in staff.roles
            for permission in role.permissions
        }),
        "assigned_units": [
            {
                "code": assignment.workflow_unit.code,
                "name": assignment.workflow_unit.name,
            }
            for assignment in assignments
        ],
    }


@router.get("/vendor/me")
def vendor_profile(
    vendor: Vendor = Depends(get_current_vendor)
):
    return {
        "id": vendor.id,
        "company_code": vendor.company_code,
        "company_name": vendor.company_name,
        "email": vendor.email
    }