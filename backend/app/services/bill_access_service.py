from fastapi import HTTPException
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.models import Bill, Department, StaffUnitAssignment, StaffUser, WorkflowUnit


SYSTEM_WIDE_ROLES = {"ADMIN", "DAK_STAFF"}


def staff_has_permission(staff: StaffUser, permission_code: str) -> bool:
    return any(
        permission.code == permission_code
        for role in staff.roles
        for permission in role.permissions
    )


def is_system_wide_bill_viewer(staff: StaffUser) -> bool:
    return any(role.code in SYSTEM_WIDE_ROLES for role in staff.roles)


def assigned_workflow_unit_ids(
    db: Session, staff_id: int, role_codes: set[str] | None = None
) -> list[int]:
    query = (
        select(StaffUnitAssignment.workflow_unit_id)
        .join(WorkflowUnit, WorkflowUnit.id == StaffUnitAssignment.workflow_unit_id)
        .where(StaffUnitAssignment.staff_id == staff_id)
    )
    role_codes = role_codes or set()
    restrictions = []
    if "DAK_STAFF" in role_codes:
        restrictions.append(func.lower(WorkflowUnit.code) == "unit-dak")
    if "FINANCE_STAFF" in role_codes:
        query = query.outerjoin(Department, Department.id == WorkflowUnit.department_id)
        restrictions.append(func.lower(Department.name) == "finance")
    if "CASH_STAFF" in role_codes:
        restrictions.append(func.lower(WorkflowUnit.code) == "unit-cash")
    if restrictions:
        query = query.where(or_(*restrictions))
    return list(db.scalars(query).all())


def staff_role_codes(staff: StaffUser) -> set[str]:
    return {role.code for role in staff.roles}


def require_bill_view_permission(staff: StaffUser) -> None:
    if not (
        staff_has_permission(staff, "bills.view_all")
        or staff_has_permission(staff, "bills.view_assigned")
    ):
        raise HTTPException(status_code=403, detail="Bill viewing permission required.")


def require_bill_registration_access(staff: StaffUser) -> None:
    if not staff_role_codes(staff).intersection({"ADMIN", "DAK_STAFF"}):
        raise HTTPException(status_code=403, detail="Only Admin and DAK staff may register bills.")
    if not staff_has_permission(staff, "bills.register"):
        raise HTTPException(status_code=403, detail="Bill registration permission required.")


def scope_bill_query(db: Session, query, staff: StaffUser):
    require_bill_view_permission(staff)
    if is_system_wide_bill_viewer(staff):
        return query
    unit_ids = assigned_workflow_unit_ids(db, staff.id, staff_role_codes(staff))
    if not unit_ids:
        return query.where(Bill.id == -1)
    return query.where(Bill.current_workflow_unit_id.in_(unit_ids))


def get_viewable_bill(db: Session, bill_id: int, staff: StaffUser) -> Bill:
    require_bill_view_permission(staff)
    query = select(Bill).where(Bill.id == bill_id)
    if not is_system_wide_bill_viewer(staff):
        unit_ids = assigned_workflow_unit_ids(db, staff.id, staff_role_codes(staff))
        query = query.where(Bill.current_workflow_unit_id.in_(unit_ids))
    bill = db.scalar(query)
    if bill is None:
        raise HTTPException(status_code=404, detail="Bill not found.")
    return bill


def require_bill_action_access(db: Session, bill: Bill, staff: StaffUser) -> None:
    if not staff_has_permission(staff, "bills.update_tracking"):
        raise HTTPException(status_code=403, detail="Bill tracking permission required.")
    if "ADMIN" in staff_role_codes(staff):
        return
    allowed_unit_ids = assigned_workflow_unit_ids(
        db, staff.id, staff_role_codes(staff)
    )
    if bill.current_workflow_unit_id not in allowed_unit_ids:
        raise HTTPException(
            status_code=403,
            detail="You are not assigned to the bill's current workflow unit.",
        )
