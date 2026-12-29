from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.database import get_db
from app.core.dependencies import get_current_staff, require_permission
from app.models.staff_user import StaffUser
from app.schemas.vendor import (
    VendorCreate,
    VendorResponse,
    VendorStatusUpdate,
    VendorUpdate,
)
from app.services.vendor_service import (
    create_vendor,
    get_vendors,
    update_vendor,
    update_vendor_status,
)
from app.services.bill_access_service import require_bill_registration_access, staff_has_permission


router = APIRouter(
    prefix="/api/vendors",
    tags=["Vendor Management"],
)


@router.post("/", response_model=VendorResponse, status_code=201)
def register_vendor(
    vendor_data: VendorCreate,
    db: Session = Depends(get_db),
    current_staff: StaffUser = Depends(
        require_permission("vendors.manage")
    ),
):
    return create_vendor(db, vendor_data)


@router.get("/", response_model=list[VendorResponse])
def list_vendors(
    search: str | None = Query(default=None, max_length=100),
    skip: int = Query(default=0, ge=0),
    limit: int = Query(default=20, ge=1, le=100),
    db: Session = Depends(get_db),
    current_staff: StaffUser = Depends(get_current_staff),
):
    if not staff_has_permission(current_staff, "vendors.manage"):
        require_bill_registration_access(db, current_staff)
    return get_vendors(
        db=db,
        search=search,
        skip=skip,
        limit=limit,
    )


@router.patch("/{vendor_id}", response_model=VendorResponse)
def edit_vendor(
    vendor_id: int,
    vendor_data: VendorUpdate,
    db: Session = Depends(get_db),
    current_staff: StaffUser = Depends(
        require_permission("vendors.manage")
    ),
):
    return update_vendor(
        db=db,
        vendor_id=vendor_id,
        vendor_data=vendor_data,
    )


@router.patch("/{vendor_id}/status", response_model=VendorResponse)
def change_vendor_status(
    vendor_id: int,
    status_data: VendorStatusUpdate,
    db: Session = Depends(get_db),
    current_staff: StaffUser = Depends(
        require_permission("vendors.manage")
    ),
):
    return update_vendor_status(
        db=db,
        vendor_id=vendor_id,
        is_active=status_data.is_active,
    )
