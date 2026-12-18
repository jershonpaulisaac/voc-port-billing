
from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import (
    Bill,
    WorkflowUnit,
    TrackingEvent,
    PermittedTransition,
    StaffUnitAssignment,
)
from app.schemas.tracking import TrackingUpdate
from app.services.notification_service import create_notification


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

        is_admin = any(
            role.code == "ADMIN"
            for role in staff.roles
        )

        # 3. Verify staff unit assignment
        if not is_admin:
            assignment = db.scalar(
                select(StaffUnitAssignment).where(
                    StaffUnitAssignment.staff_id == staff_id,
                    StaffUnitAssignment.workflow_unit_id
                    == bill.current_workflow_unit_id,
                )
            )

            if assignment is None:
                raise HTTPException(
                    status_code=403,
                    detail="You are not assigned to the bill's current workflow unit.",
                )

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
