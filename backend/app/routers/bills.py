
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.dependencies import get_current_staff, get_current_vendor, require_permission
from app.database import get_db
from app.models import Bill, PermittedTransition, StaffUser, Vendor, WorkflowUnit
from app.schemas.bill import BillCancelRequest, BillCreate, BillResponse
from app.schemas.tracking import (
    StaffTrackingHistoryResponse,
    TrackingUpdate,
    VendorTrackingHistoryResponse,
)
from app.schemas.transition import TransitionResponse
from app.services.bill_access_service import (
    get_viewable_bill,
    require_bill_action_access,
    require_bill_registration_access,
    scope_bill_query,
    scope_historical_bill_query,
)
from app.services.bill_service import cancel_dak_bill, get_bill_by_id, get_bills, register_bill
from app.services.tracking_service import (
    get_tracking_history,
    mark_bill_paid,
    update_bill_tracking,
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
    require_bill_registration_access(db, staff)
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


@router.get("/historical", response_model=list[BillResponse])
def list_historical_bills(
    skip: int = Query(default=0, ge=0),
    limit: int = Query(default=20, ge=1, le=100),
    db: Session = Depends(get_db),
    staff: StaffUser = Depends(get_current_staff),
):
    query = scope_historical_bill_query(db, select(Bill), staff)
    return list(db.scalars(
        query.order_by(Bill.registered_at.desc(), Bill.id.desc())
        .offset(skip).limit(limit)
    ).all())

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

    events = get_tracking_history(db=db, bill_id=bill_id)
    return [
        {
            "id": event.id,
            "bill_id": event.bill_id,
            "previous_status": event.previous_status,
            "new_status": event.new_status,
            "event_type": event.event_type,
            "previous_workflow_unit_name": (
                event.previous_workflow_unit.name
                if event.previous_workflow_unit is not None
                else None
            ),
            "new_workflow_unit_name": event.new_workflow_unit.name,
            "vendor_visible_remark": event.vendor_visible_remark,
            "event_at": event.event_at,
        }
        for event in events
    ]

@router.get("/{bill_id}", response_model=BillResponse)
def get_staff_bill(
    bill_id: int,
    db: Session = Depends(get_db),
    staff: StaffUser = Depends(get_current_staff),
):
    return get_viewable_bill(db, bill_id, staff)


@router.post("/{bill_id}/cancel", response_model=BillResponse)
def cancel_bill(
    bill_id: int,
    cancellation: BillCancelRequest,
    db: Session = Depends(get_db),
    staff: StaffUser = Depends(get_current_staff),
):
    return cancel_dak_bill(db, bill_id, cancellation, staff)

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


@router.post("/{bill_id}/mark-paid")
def mark_paid(
    bill_id: int,
    db: Session = Depends(get_db),
    staff: StaffUser = Depends(require_permission("bills.update_tracking")),
):
    event = mark_bill_paid(db=db, bill_id=bill_id, staff_id=staff.id)
    return {
        "message": "Bill payment completed successfully",
        "bill_id": event.bill_id,
        "tracking_event_id": event.id,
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
    query = select(PermittedTransition).join(
            WorkflowUnit, WorkflowUnit.id == PermittedTransition.target_unit_id
        ).where(
            PermittedTransition.source_unit_id == bill.current_workflow_unit_id,
            PermittedTransition.source_status == bill.current_status,
            PermittedTransition.is_active.is_(True),
            WorkflowUnit.is_active.is_(True),
        )
    source_unit = db.get(WorkflowUnit, bill.current_workflow_unit_id)
    if source_unit is not None and source_unit.code == "UNIT-DAK":
        query = query.where(WorkflowUnit.code != "UNIT-CASH")
    if source_unit is not None and source_unit.code == "UNIT-CASH":
        query = query.where(WorkflowUnit.code != "UNIT-CASH")
    return list(db.scalars(query.order_by(PermittedTransition.id)).all())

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
