
from fastapi import HTTPException
from sqlalchemy import exists, or_, select
from sqlalchemy.orm import Session

from app.models import Bill, StaffUnitAssignment, StaffUser, TrackingEvent, WorkflowUnit


SYSTEM_WIDE_ROLES = {"ADMIN", "DAK_STAFF", "MANAGEMENT_VIEWER"}


def staff_has_permission(staff: StaffUser, permission_code: str) -> bool:
    return any(
        permission.code == permission_code
        for role in staff.roles
        for permission in role.permissions
    )


def staff_role_codes(staff: StaffUser) -> set[str]:
    return {role.code for role in staff.roles}


def is_system_wide_bill_viewer(db: Session, staff: StaffUser) -> bool:
    if staff_role_codes(staff).intersection(SYSTEM_WIDE_ROLES):
        return True
    return False


def assigned_workflow_unit_ids(
    db: Session, staff_id: int, role_codes: set[str] | None = None
) -> list[int]:
    query = (
        select(StaffUnitAssignment.workflow_unit_id)
        .where(StaffUnitAssignment.staff_id == staff_id)
    )
    return list(db.scalars(query).all())


def require_bill_view_permission(staff: StaffUser) -> None:
    if not (
        staff_has_permission(staff, "bills.view_all")
        or staff_has_permission(staff, "bills.view_assigned")
    ):
        raise HTTPException(
            status_code=403,
            detail="Bill viewing permission required.",
        )


def require_bill_registration_access(db: Session, staff: StaffUser) -> None:
    role_codes = staff_role_codes(staff)

    if "ADMIN" in role_codes:
        return

    if "DAK_STAFF" not in role_codes:
        raise HTTPException(
            status_code=403,
            detail="Only Admin or DAK Staff may register bills.",
        )

    if not staff_has_permission(staff, "bills.register"):
        raise HTTPException(
            status_code=403,
            detail="Bill registration permission required.",
        )

    dak_unit_id = db.scalar(
        select(WorkflowUnit.id).where(WorkflowUnit.code == "UNIT-DAK")
    )

    if dak_unit_id is None or dak_unit_id not in assigned_workflow_unit_ids(
        db, staff.id
    ):
        raise HTTPException(
            status_code=403,
            detail="DAK Staff must be assigned to UNIT-DAK to register bills.",
        )


def scope_bill_query(db: Session, query, staff: StaffUser):
    require_bill_view_permission(staff)

    if is_system_wide_bill_viewer(db, staff):
        return query.where(Bill.current_status != "CANCELLED")

    unit_ids = assigned_workflow_unit_ids(db, staff.id)

    if not unit_ids:
        return query.where(Bill.id == -1)

    return query.where(
        Bill.current_workflow_unit_id.in_(unit_ids),
        Bill.current_status != "CANCELLED",
    )


def scope_historical_bill_query(db: Session, query, staff: StaffUser):
    require_bill_view_permission(staff)
    if is_system_wide_bill_viewer(db, staff):
        return query.where(Bill.current_status == "CANCELLED")

    unit_ids = assigned_workflow_unit_ids(db, staff.id)
    if not unit_ids:
        return query.where(Bill.id == -1)

    passed_through_assigned_unit = exists(
        select(TrackingEvent.id).where(
            TrackingEvent.bill_id == Bill.id,
            or_(
                TrackingEvent.previous_workflow_unit_id.in_(unit_ids),
                TrackingEvent.new_workflow_unit_id.in_(unit_ids),
            ),
        )
    )
    return query.where(
        passed_through_assigned_unit,
        or_(
            Bill.current_workflow_unit_id.not_in(unit_ids),
            Bill.current_status == "CANCELLED",
        ),
    )


def get_viewable_bill(db: Session, bill_id: int, staff: StaffUser) -> Bill:
    require_bill_view_permission(staff)

    query = select(Bill).where(Bill.id == bill_id)

    if not is_system_wide_bill_viewer(db, staff):
        unit_ids = assigned_workflow_unit_ids(db, staff.id)
        if not unit_ids:
            raise HTTPException(status_code=404, detail="Bill not found.")
        passed_through_assigned_unit = exists(
            select(TrackingEvent.id).where(
                TrackingEvent.bill_id == Bill.id,
                or_(
                    TrackingEvent.previous_workflow_unit_id.in_(unit_ids),
                    TrackingEvent.new_workflow_unit_id.in_(unit_ids),
                ),
            )
        )
        query = query.where(
            or_(Bill.current_workflow_unit_id.in_(unit_ids), passed_through_assigned_unit)
        )

    bill = db.scalar(query)

    if bill is None:
        raise HTTPException(status_code=404, detail="Bill not found.")

    return bill


def require_bill_action_access(db: Session, bill: Bill, staff: StaffUser) -> None:
    if bill.current_status == "CANCELLED":
        raise HTTPException(status_code=409, detail="Cancelled bills are read-only.")

    if not staff_has_permission(staff, "bills.update_tracking"):
        raise HTTPException(
            status_code=403,
            detail="Bill tracking permission required.",
        )

    role_codes = staff_role_codes(staff)
    if "ADMIN" in role_codes:
        return

    if not role_codes.intersection({"DAK_STAFF", "DEPARTMENT_STAFF", "CASH_STAFF"}):
        raise HTTPException(status_code=403, detail="Your role cannot update bill tracking.")

    allowed_unit_ids = assigned_workflow_unit_ids(db, staff.id)

    if bill.current_workflow_unit_id not in allowed_unit_ids:
        raise HTTPException(
            status_code=403,
            detail="You are not assigned to the bill's current workflow unit.",
        )
