
from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import (
    Bill,
    WorkflowUnit,
    TrackingEvent,
    PermittedTransition,
)
from app.schemas.tracking import TrackingUpdate
from app.services.notification_service import create_notification
from app.services.bill_access_service import (
    require_bill_action_access,
    staff_role_codes,
)


def update_bill_tracking(
    db: Session,
    bill_id: int,
    tracking_data: TrackingUpdate,
    staff_id: int,
) -> TrackingEvent:

    try:
        # 1. Lock and retrieve the bill
        bill = db.scalar(
            select(Bill)
            .where(Bill.id == bill_id)
            .with_for_update()
        )

        if bill is None:
            raise HTTPException(
                status_code=404,
                detail="Bill not found.",
            )

        # 2. Retrieve the staff member and roles
        from app.models import StaffUser

        staff = db.scalar(
            select(StaffUser).where(
                StaffUser.id == staff_id,
                StaffUser.is_active.is_(True),
            )
        )

        if staff is None:
            raise HTTPException(
                status_code=404,
                detail="Active staff account not found.",
            )

        # 3. Verify role and current workflow-unit assignment.
        require_bill_action_access(db, bill, staff)

        # 4. Validate destination workflow unit
        new_unit = db.scalar(
            select(WorkflowUnit).where(
                WorkflowUnit.id
                == tracking_data.new_workflow_unit_id,
                WorkflowUnit.is_active.is_(True),
            )
        )

        if new_unit is None:
            raise HTTPException(
                status_code=404,
                detail="Active destination workflow unit not found.",
            )

        # 5. Preserve previous state
        previous_unit_id = bill.current_workflow_unit_id
        previous_status = bill.current_status

        source_unit = db.get(WorkflowUnit, previous_unit_id)
        if source_unit is not None and source_unit.code == "UNIT-DAK" and new_unit.code == "UNIT-CASH":
            raise HTTPException(
                status_code=400,
                detail="DAK cannot forward bills directly to Cash.",
            )

        role_codes = staff_role_codes(staff)
        if bill.current_status == "PAID":
            raise HTTPException(status_code=409, detail="Paid bills are read-only.")
        if tracking_data.new_status == "PAID":
            raise HTTPException(
                status_code=400,
                detail="Use the Cash payment completion action to mark a bill paid.",
            )
        if "ADMIN" not in role_codes:
            source_code = source_unit.code if source_unit is not None else ""
            if "DAK_STAFF" in role_codes:
                if source_code != "UNIT-DAK" or not new_unit.code.startswith("UNIT-DEP-"):
                    raise HTTPException(
                        status_code=403,
                        detail="DAK Staff can forward bills only from DAK to a department.",
                    )
            if "CASH_STAFF" in role_codes or source_code == "UNIT-CASH":
                raise HTTPException(
                    status_code=403,
                    detail="Cash staff can only complete payment for bills assigned to Cash.",
                )
            if "DEPARTMENT_STAFF" in role_codes:
                if source_code == "UNIT-DAK":
                    allowed = new_unit.code.startswith("UNIT-DEP-")
                elif source_code == "UNIT-DEP-05":
                    allowed = (
                        new_unit.code == "UNIT-CASH"
                        or (
                            new_unit.code.startswith("UNIT-DEP-")
                            and new_unit.code != "UNIT-DEP-05"
                        )
                    )
                elif source_code.startswith("UNIT-DEP-"):
                    allowed = new_unit.code == "UNIT-DEP-05"
                else:
                    allowed = False
                if not allowed:
                    raise HTTPException(
                        status_code=403,
                        detail="This role cannot forward a bill to that workflow unit.",
                    )

        # 6. Find the configured permitted transition
        transition = db.scalar(
            select(PermittedTransition).where(
                PermittedTransition.source_unit_id
                == previous_unit_id,
                PermittedTransition.target_unit_id
                == new_unit.id,
                PermittedTransition.source_status
                == previous_status,
                PermittedTransition.target_status
                == tracking_data.new_status,
                PermittedTransition.is_active.is_(True),
            )
        )

        if transition is None:
            raise HTTPException(
                status_code=400,
                detail="This workflow transition is not configured or is inactive.",
            )

        # 7. Enforce required remarks
        if transition.requires_remark:
            has_remark = (
                bool(tracking_data.vendor_visible_remark)
                or bool(tracking_data.internal_remark)
            )

            if not has_remark:
                raise HTTPException(
                    status_code=400,
                    detail="A remark is required for this transition.",
                )

        # 8. Create tracking event
        event = TrackingEvent(
            bill_id=bill.id,
            previous_workflow_unit_id=previous_unit_id,
            new_workflow_unit_id=new_unit.id,
            previous_status=previous_status,
            new_status=tracking_data.new_status,
            event_type=tracking_data.event_type,
            actor_id=staff_id,
            vendor_visible_remark=tracking_data.vendor_visible_remark,
            internal_remark=tracking_data.internal_remark,
        )

        # 9. Update bill snapshot
        bill.current_workflow_unit_id = new_unit.id
        bill.current_status = tracking_data.new_status

        db.add(event)

        # 10. Create vendor notification
        notification_message = (
            tracking_data.vendor_visible_remark
            or (
                f"Your bill {bill.tracking_reference} "
                f"has been updated. Current status: "
                f"{tracking_data.new_status}. "
                f"Current location: {new_unit.name}."
            )
        )

        create_notification(
            db=db,
            title="Bill Tracking Update",
            message=notification_message,
            recipient_type="VENDOR",
            vendor_id=bill.vendor_id,
        )

        # 11. Commit all changes together
        db.commit()
        db.refresh(event)

        return event

    except Exception:
        db.rollback()
        raise


def mark_bill_paid(db: Session, bill_id: int, staff_id: int) -> TrackingEvent:
    try:
        bill = db.scalar(
            select(Bill).where(Bill.id == bill_id).with_for_update()
        )
        if bill is None:
            raise HTTPException(status_code=404, detail="Bill not found.")

        from app.models import StaffUser

        staff = db.scalar(select(StaffUser).where(
            StaffUser.id == staff_id,
            StaffUser.is_active.is_(True),
        ))
        if staff is None:
            raise HTTPException(status_code=404, detail="Active staff account not found.")

        require_bill_action_access(db, bill, staff)
        role_codes = staff_role_codes(staff)
        cash = db.scalar(select(WorkflowUnit).where(WorkflowUnit.code == "UNIT-CASH"))
        if cash is None or bill.current_workflow_unit_id != cash.id:
            raise HTTPException(status_code=409, detail="Only bills currently assigned to Cash can be marked paid.")
        if "ADMIN" not in role_codes and "CASH_STAFF" not in role_codes:
            raise HTTPException(status_code=403, detail="Cash Staff permission is required to complete payment.")
        if bill.current_status == "PAID":
            raise HTTPException(status_code=409, detail="This bill is already paid.")

        transition = db.scalar(select(PermittedTransition).where(
            PermittedTransition.source_unit_id == cash.id,
            PermittedTransition.target_unit_id == cash.id,
            PermittedTransition.source_status == bill.current_status,
            PermittedTransition.target_status == "PAID",
            PermittedTransition.is_active.is_(True),
        ))
        if transition is None:
            raise HTTPException(status_code=400, detail="Cash payment completion is not configured.")

        event = TrackingEvent(
            bill_id=bill.id,
            previous_workflow_unit_id=cash.id,
            new_workflow_unit_id=cash.id,
            previous_status=bill.current_status,
            new_status="PAID",
            event_type="PAYMENT_COMPLETED",
            actor_id=staff.id,
            vendor_visible_remark="Payment completed.",
        )
        bill.current_status = "PAID"
        db.add(event)
        create_notification(
            db=db,
            title="Bill Payment Completed",
            message=f"Payment for bill {bill.tracking_reference} has been completed.",
            recipient_type="VENDOR",
            vendor_id=bill.vendor_id,
        )
        db.commit()
        db.refresh(event)
        return event
    except Exception:
        db.rollback()
        raise


def get_tracking_history(
    db: Session,
    bill_id: int,
) -> list[TrackingEvent]:

    return list(
        db.scalars(
            select(TrackingEvent)
            .where(TrackingEvent.bill_id == bill_id)
            .order_by(
                TrackingEvent.event_at.asc(),
                TrackingEvent.id.asc(),
            )
        ).all()
    )
