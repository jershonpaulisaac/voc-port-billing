
from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session
from fastapi import HTTPException, Query
from app.schemas.tracking import TrackingUpdate
from app.services.tracking_service import update_bill_tracking

from app.core.dependencies import get_current_vendor
from app.models import Vendor
from app.services.bill_service import get_bills, get_bill_by_id


from app.database import get_db
from app.models import StaffUser
from app.schemas.bill import BillCreate, BillResponse
from app.services.bill_service import register_bill
from app.core.dependencies import get_current_staff, require_permission
from app.services.bill_access_service import (
    get_viewable_bill,
    require_bill_registration_access,
    require_bill_action_access,
    scope_bill_query,
)
from app.models import Bill, PermittedTransition, WorkflowUnit
from sqlalchemy import select
from app.schemas.transition import TransitionResponse

from app.schemas.tracking import (
    TrackingUpdate,
    VendorTrackingHistoryResponse,
    StaffTrackingHistoryResponse,
)

from app.services.tracking_service import (
    update_bill_tracking,
    get_tracking_history,
)

router = APIRouter(
    prefix="/api/bills",
    tags=["Bills"],
)


@router.post(
    "/",
    response_model=BillResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_bill(
    bill_data: BillCreate,
    db: Session = Depends(get_db),
    staff: StaffUser = Depends(get_current_staff),
):
    require_bill_registration_access(staff)
    return register_bill(
        db=db,
        bill_data=bill_data,
        staff_id=staff.id,
    )

@router.get("/", response_model=list[BillResponse])
def list_bills(
    skip: int = Query(default=0, ge=0),
    limit: int = Query(default=20, ge=1, le=100),
    db: Session = Depends(get_db),
    staff: StaffUser = Depends(get_current_staff),
):
    query = scope_bill_query(db, select(Bill), staff)
    return list(db.scalars(query.order_by(Bill.registered_at.desc(), Bill.id.desc()).offset(skip).limit(limit)).all())

@router.get("/vendor/my", response_model=list[BillResponse])
def list_vendor_bills(
    skip: int = Query(default=0, ge=0),
    limit: int = Query(default=20, ge=1, le=100),
    db: Session = Depends(get_db),
    vendor: Vendor = Depends(get_current_vendor),
):
    return get_bills(
        db=db,
        skip=skip,
        limit=limit,
        vendor_id=vendor.id,
    )

@router.get("/vendor/my/{bill_id}", response_model=BillResponse)
def get_vendor_bill(
    bill_id: int,
    db: Session = Depends(get_db),
    vendor: Vendor = Depends(get_current_vendor),
):
    bill = get_bill_by_id(
        db=db,
        bill_id=bill_id,
        vendor_id=vendor.id,
    )

    if bill is None:
        raise HTTPException(
            status_code=404,
            detail="Bill not found",
        )

    return bill

@router.get(
    "/vendor/my/{bill_id}/tracking-history",
    response_model=list[VendorTrackingHistoryResponse],
)
def get_vendor_tracking_history(
    bill_id: int,
    db: Session = Depends(get_db),
    vendor: Vendor = Depends(get_current_vendor),
):
    bill = get_bill_by_id(
        db=db,
        bill_id=bill_id,
        vendor_id=vendor.id,
    )

    if bill is None:
        raise HTTPException(
            status_code=404,
            detail="Bill not found",
        )

    return get_tracking_history(db=db, bill_id=bill_id)

@router.get("/{bill_id}", response_model=BillResponse)
def get_staff_bill(
    bill_id: int,
    db: Session = Depends(get_db),
    staff: StaffUser = Depends(get_current_staff),
):
    return get_viewable_bill(db, bill_id, staff)

@router.patch("/{bill_id}/tracking")
def update_tracking(
    bill_id: int,
    tracking_data: TrackingUpdate,
    db: Session = Depends(get_db),
    staff: StaffUser = Depends(
        require_permission("bills.update_tracking")
    ),
):
    get_viewable_bill(db, bill_id, staff)
    event = update_bill_tracking(
        db=db,
        bill_id=bill_id,
        tracking_data=tracking_data,
        staff_id=staff.id,
    )

    return {
        "message": "Bill tracking updated successfully",
        "bill_id": event.bill_id,
        "tracking_event_id": event.id,
        "new_workflow_unit_id": event.new_workflow_unit_id,
        "new_status": event.new_status,
        "event_type": event.event_type,
        "event_at": event.event_at,
    }


@router.get("/{bill_id}/available-transitions", response_model=list[TransitionResponse])
def available_bill_transitions(
    bill_id: int,
    db: Session = Depends(get_db),
    staff: StaffUser = Depends(require_permission("bills.update_tracking")),
):
    bill = get_viewable_bill(db, bill_id, staff)
    require_bill_action_access(db, bill, staff)
    return list(db.scalars(
        select(PermittedTransition).join(
            WorkflowUnit, WorkflowUnit.id == PermittedTransition.target_unit_id
        ).where(
            PermittedTransition.source_unit_id == bill.current_workflow_unit_id,
            PermittedTransition.source_status == bill.current_status,
            PermittedTransition.is_active.is_(True),
            WorkflowUnit.is_active.is_(True),
        ).order_by(PermittedTransition.id)
    ).all())

@router.get(
    "/{bill_id}/tracking-history",
    response_model=list[StaffTrackingHistoryResponse],
)
def staff_tracking_history(
    bill_id: int,
    db: Session = Depends(get_db),
    staff: StaffUser = Depends(get_current_staff),
):
    get_viewable_bill(db, bill_id, staff)
    return get_tracking_history(db=db, bill_id=bill_id)
