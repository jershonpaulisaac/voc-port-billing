
from datetime import datetime, timezone
from uuid import uuid4

from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.models import Bill, Department, Vendor, WorkflowUnit, TrackingEvent, StaffUser
from app.schemas.bill import BillCancelRequest, BillCreate
from app.services.bill_access_service import require_bill_action_access, staff_role_codes


def register_bill(
    db: Session,
    bill_data: BillCreate,
    staff_id: int,
) -> Bill:

    # 1. Check whether the vendor exists and is active
    vendor = db.scalar(
        select(Vendor).where(
            Vendor.id == bill_data.vendor_id,
            Vendor.is_active.is_(True),
        )
    )

    if vendor is None:
        raise HTTPException(status_code=404, detail="Active vendor not found")

    # 2. Check whether the department exists and is active
    department = db.scalar(
        select(Department).where(
            Department.id == bill_data.department_id,
            Department.is_active.is_(True),
        )
    )

    if department is None:
        raise HTTPException(status_code=404, detail="Active department not found")

    # 3. Find the initial DAK workflow unit
    dak_unit = db.scalar(
        select(WorkflowUnit).where(
            WorkflowUnit.code == "UNIT-DAK",
            WorkflowUnit.is_active.is_(True),
        )
    )

    if dak_unit is None:
        raise HTTPException(status_code=500, detail="DAK workflow unit is not configured")

    # 4. Check for an existing invoice number for this vendor
    existing_bill = db.scalar(
        select(Bill).where(
            Bill.vendor_id == bill_data.vendor_id,
            Bill.vendor_invoice_number == bill_data.vendor_invoice_number,
        )
    )

    if existing_bill is not None:
        raise HTTPException(
            status_code=409,
            detail="This invoice number is already registered for this vendor",
        )

    # 5. Generate a unique internal tracking reference
    tracking_reference = (
        f"VOC-{datetime.now(timezone.utc):%Y%m%d}-{uuid4().hex[:8].upper()}"
    )

    try:
        # 6. Create the bill
        bill = Bill(
            tracking_reference=tracking_reference,
            vendor_invoice_number=bill_data.vendor_invoice_number,
            vendor_id=bill_data.vendor_id,
            department_id=bill_data.department_id,
            current_workflow_unit_id=dak_unit.id,
            current_status="REGISTERED",
            bill_date=bill_data.bill_date,
            amount=bill_data.amount,
            currency=bill_data.currency.upper(),
            description=bill_data.description,
            created_by=staff_id,
        )

        db.add(bill)
        db.flush()

        # 7. Create the initial tracking event
        initial_event = TrackingEvent(
            bill_id=bill.id,
            previous_workflow_unit_id=None,
            new_workflow_unit_id=dak_unit.id,
            previous_status=None,
            new_status="REGISTERED",
            event_type="REGISTERED",
            actor_id=staff_id,
            vendor_visible_remark="Bill successfully registered and received at DAK.",
            internal_remark="Initial bill registration.",
        )

        db.add(initial_event)

        # 8. Save both records in one transaction
        db.commit()
        db.refresh(bill)

        return bill

    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=409,
            detail="A conflicting bill record already exists",
        )

    except Exception:
        db.rollback()
        raise


def get_bills(
    db: Session,
    skip: int = 0,
    limit: int = 20,
    vendor_id: int | None = None,
    search: str | None = None,
    department_id: int | None = None,
    workflow_unit_id: int | None = None,
    status: str | None = None,
) -> list[Bill]:

    query = select(Bill)

    # Restrict results to a specific vendor when required
    if vendor_id is not None:
        query = query.where(Bill.vendor_id == vendor_id)

    # Search by internal tracking reference or vendor invoice number
    if search:
        search_term = f"%{search.strip()}%"
        query = query.where(
            Bill.tracking_reference.ilike(search_term)
            | Bill.vendor_invoice_number.ilike(search_term)
        )

    # Filter by responsible department
    if department_id is not None:
        query = query.where(Bill.department_id == department_id)

    # Filter by current workflow unit
    if workflow_unit_id is not None:
        query = query.where(
            Bill.current_workflow_unit_id == workflow_unit_id
        )

    # Filter by current bill status
    if status:
        query = query.where(
            Bill.current_status.ilike(status.strip())
        )

    # Latest registered bills first
    query = query.order_by(Bill.registered_at.desc(), Bill.id.desc())

    # Pagination
    query = query.offset(skip).limit(limit)

    return list(db.scalars(query).all())

def get_bill_by_id(
    db: Session,
    bill_id: int,
    vendor_id: int | None = None,
) -> Bill | None:

    query = select(Bill).where(Bill.id == bill_id)

    # Restrict vendor access to their own bills
    if vendor_id is not None:
        query = query.where(Bill.vendor_id == vendor_id)

    return db.scalar(query)


def cancel_dak_bill(
    db: Session,
    bill_id: int,
    cancellation: BillCancelRequest,
    staff: StaffUser,
) -> Bill:
    reason = cancellation.reason.strip()
    if not reason:
        raise HTTPException(status_code=422, detail="A cancellation reason is required.")
    try:
        bill = db.scalar(
            select(Bill).where(Bill.id == bill_id).with_for_update()
        )
        if bill is None:
            raise HTTPException(status_code=404, detail="Bill not found.")

        role_codes = staff_role_codes(staff)
        if not role_codes.intersection({"ADMIN", "DAK_STAFF"}):
            raise HTTPException(
                status_code=403,
                detail="Only Admin or DAK Staff may cancel a bill.",
            )
        require_bill_action_access(db, bill, staff)

        dak_unit_id = db.scalar(
            select(WorkflowUnit.id).where(WorkflowUnit.code == "UNIT-DAK")
        )
        if dak_unit_id is None or bill.current_workflow_unit_id != dak_unit_id:
            raise HTTPException(
                status_code=409,
                detail="A bill can only be cancelled before it leaves DAK.",
            )
        if bill.current_status == "PAID":
            raise HTTPException(
                status_code=409,
                detail="A paid bill cannot be cancelled.",
            )

        moved_beyond_dak = db.scalar(
            select(TrackingEvent.id).where(
                TrackingEvent.bill_id == bill.id,
                (TrackingEvent.new_workflow_unit_id != dak_unit_id)
                | (
                    TrackingEvent.previous_workflow_unit_id.is_not(None)
                    & (TrackingEvent.previous_workflow_unit_id != dak_unit_id)
                ),
            ).limit(1)
        )
        if moved_beyond_dak is not None:
            raise HTTPException(
                status_code=409,
                detail="A bill with workflow history beyond DAK cannot be cancelled.",
            )

        previous_status = bill.current_status
        bill.current_status = "CANCELLED"
        db.add(TrackingEvent(
            bill_id=bill.id,
            previous_workflow_unit_id=dak_unit_id,
            new_workflow_unit_id=dak_unit_id,
            previous_status=previous_status,
            new_status="CANCELLED",
            event_type="CANCELLED",
            actor_id=staff.id,
            vendor_visible_remark="This bill registration was cancelled by the Port Authority.",
            internal_remark=reason,
        ))
        db.commit()
        db.refresh(bill)
        return bill
    except Exception:
        db.rollback()
        raise
