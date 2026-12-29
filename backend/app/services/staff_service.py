
from fastapi import HTTPException
from sqlalchemy import select, or_
from sqlalchemy.orm import Session
from sqlalchemy.exc import IntegrityError

from app.models.staff_user import StaffUser
from app.models.role import Role
from app.models.workflow_unit import WorkflowUnit
from app.models.staff_unit_assignment import StaffUnitAssignment

from app.schemas.staff import StaffCreate
from app.core.security import hash_password


def create_staff(db: Session, staff_data: StaffCreate) -> StaffUser:
    if len(staff_data.role_ids) != 1:
        raise HTTPException(
            status_code=400,
            detail="Exactly one role must be assigned.",
        )

    existing_staff = db.scalar(
        select(StaffUser).where(
            or_(
                StaffUser.employee_code == staff_data.employee_code.strip(),
                StaffUser.username == staff_data.username.strip(),
                StaffUser.email == str(staff_data.email)
                if staff_data.email else False,
            )
        )
    )

    if existing_staff:
        raise HTTPException(
            status_code=409,
            detail="Employee code, username, or email already exists",
        )

    role = db.get(Role, staff_data.role_ids[0])

    if role is None:
        raise HTTPException(status_code=404, detail="Role not found")

    allowed_roles = {
        "ADMIN",
        "DAK_STAFF",
        "DEPARTMENT_STAFF",
        "MANAGEMENT_VIEWER",
        "CASH_STAFF",
    }

    if role.code not in allowed_roles:
        raise HTTPException(status_code=400, detail="Invalid staff role")

    assigned_unit = None
    if role.code in {"DAK_STAFF", "CASH_STAFF"}:
        if staff_data.workflow_unit_id is not None:
            raise HTTPException(status_code=400, detail="This role's workflow unit is assigned automatically.")
        unit_code = "UNIT-DAK" if role.code == "DAK_STAFF" else "UNIT-CASH"
        assigned_unit = db.scalar(
            select(WorkflowUnit).where(
                WorkflowUnit.code == unit_code,
                WorkflowUnit.is_active.is_(True),
            )
        )
        if assigned_unit is None:
            raise HTTPException(
                status_code=500,
                detail=f"Active {unit_code} workflow unit not found",
            )
    elif role.code == "DEPARTMENT_STAFF":
        if staff_data.workflow_unit_id is None:
            raise HTTPException(status_code=400, detail="Department Staff must be assigned to one normal department.")
        assigned_unit = db.scalar(select(WorkflowUnit).where(
            WorkflowUnit.id == staff_data.workflow_unit_id,
            WorkflowUnit.is_active.is_(True),
            WorkflowUnit.code.like("UNIT-DEP-%"),
        ))
        if assigned_unit is None:
            raise HTTPException(status_code=400, detail="Department Staff must be assigned to an active normal department.")
    elif staff_data.workflow_unit_id is not None:
        raise HTTPException(status_code=400, detail="Admin and Management Viewer do not have workflow-unit assignments.")

    staff = StaffUser(
        employee_code=staff_data.employee_code.strip(),
        full_name=staff_data.full_name.strip(),
        username=staff_data.username.strip(),
        email=str(staff_data.email) if staff_data.email else None,
        password_hash=hash_password(staff_data.password),
        roles=[role],
    )

    try:
        db.add(staff)
        db.flush()

        if assigned_unit is not None:
            db.add(
                StaffUnitAssignment(
                    staff_id=staff.id,
                    workflow_unit_id=assigned_unit.id,
                )
            )

        db.commit()
        db.refresh(staff)
        return staff

    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=409,
            detail="A staff account with these details already exists",
        )

def get_staff_members(
    db: Session,
    search: str | None = None,
    skip: int = 0,
    limit: int = 20,
):
    query = select(StaffUser)

    if search:
        term = f"%{search.strip()}%"
        query = query.where(
            or_(
                StaffUser.employee_code.ilike(term),
                StaffUser.full_name.ilike(term),
                StaffUser.username.ilike(term),
            )
        )

    query = query.order_by(StaffUser.full_name.asc(), StaffUser.id.asc())
    query = query.offset(skip).limit(limit)

    return list(db.scalars(query).all())



def assign_staff_roles(
    db: Session,
    staff_id: int,
    role_ids: list[int],
    workflow_unit_id: int | None = None,
) -> StaffUser:
    staff = db.get(StaffUser, staff_id)

    if staff is None:
        raise HTTPException(status_code=404, detail="Staff member not found")

    if len(role_ids) != 1:
        raise HTTPException(
            status_code=400,
            detail="Exactly one role must be assigned.",
        )

    role = db.scalar(select(Role).where(Role.id == role_ids[0]))

    if role is None:
        raise HTTPException(status_code=404, detail="Role not found")

    allowed_roles = {
        "ADMIN",
        "DAK_STAFF",
        "DEPARTMENT_STAFF",
        "MANAGEMENT_VIEWER",
        "CASH_STAFF",
    }

    if role.code not in allowed_roles:
        raise HTTPException(status_code=400, detail="Invalid staff role")

    assignments = list(db.scalars(select(StaffUnitAssignment).where(
        StaffUnitAssignment.staff_id == staff_id,
    )).all())
    assigned_unit = None
    if role.code in {"DAK_STAFF", "CASH_STAFF"}:
        if workflow_unit_id is not None:
            raise HTTPException(status_code=400, detail="This role's workflow unit is assigned automatically.")
        unit_code = "UNIT-DAK" if role.code == "DAK_STAFF" else "UNIT-CASH"
        assigned_unit = db.scalar(select(WorkflowUnit).where(
            WorkflowUnit.code == unit_code,
            WorkflowUnit.is_active.is_(True),
        ))
        if assigned_unit is None:
            raise HTTPException(status_code=500, detail=f"Active {unit_code} workflow unit not found")
    elif role.code == "DEPARTMENT_STAFF":
        if workflow_unit_id is not None:
            assigned_unit = db.scalar(select(WorkflowUnit).where(
                WorkflowUnit.id == workflow_unit_id,
                WorkflowUnit.is_active.is_(True),
                WorkflowUnit.code.like("UNIT-DEP-%"),
            ))
            if assigned_unit is None:
                raise HTTPException(status_code=400, detail="Department Staff must be assigned to an active normal department.")
        else:
            valid = [
                item for item in assignments
                if (db.get(WorkflowUnit, item.workflow_unit_id) is not None
                    and db.get(WorkflowUnit, item.workflow_unit_id).code.startswith("UNIT-DEP-"))
            ]
            if len(valid) != 1:
                raise HTTPException(status_code=400, detail="Select exactly one normal department for Department Staff.")
            assigned_unit = db.get(WorkflowUnit, valid[0].workflow_unit_id)
    elif workflow_unit_id is not None:
        raise HTTPException(status_code=400, detail="Admin and Management Viewer do not have workflow-unit assignments.")

    try:
        staff.roles = [role]
        for assignment in assignments:
            db.delete(assignment)
        if assigned_unit is not None:
            db.add(StaffUnitAssignment(staff_id=staff_id, workflow_unit_id=assigned_unit.id))

        db.commit()
        db.refresh(staff)
        return staff

    except Exception:
        db.rollback()
        raise


def assign_staff_to_unit(
    db: Session,
    staff_id: int,
    workflow_unit_id: int,
) -> StaffUnitAssignment:
    staff = db.get(StaffUser, staff_id)

    if staff is None:
        raise HTTPException(status_code=404, detail="Staff member not found")

    if "DEPARTMENT_STAFF" not in {
        role.code for role in staff.roles
    }:
        raise HTTPException(
            status_code=403,
            detail="Only Department Staff can be assigned to a department or DAK.",
        )

    unit = db.scalar(
        select(WorkflowUnit).where(
            WorkflowUnit.id == workflow_unit_id,
            WorkflowUnit.is_active.is_(True),
        )
    )

    if unit is None:
        raise HTTPException(
            status_code=404,
            detail="Active workflow unit not found",
        )

    if not (
        unit.code.startswith("UNIT-DEP-")
    ):
        raise HTTPException(
            status_code=400,
            detail="Department Staff can only be assigned to a normal department workflow unit.",
        )

    try:
        existing_assignments = list(
            db.scalars(
                select(StaffUnitAssignment).where(
                    StaffUnitAssignment.staff_id == staff_id
                )
            ).all()
        )

        for assignment in existing_assignments:
            if assignment.workflow_unit_id == workflow_unit_id:
                db.commit()
                db.refresh(assignment)
                return assignment

            db.delete(assignment)

        assignment = StaffUnitAssignment(
            staff_id=staff_id,
            workflow_unit_id=workflow_unit_id,
        )

        db.add(assignment)
        db.commit()
        db.refresh(assignment)
        return assignment

    except Exception:
        db.rollback()
        raise

def update_staff_status(
    db: Session,
    staff_id: int,
    is_active: bool,
) -> StaffUser:

    staff = db.get(StaffUser, staff_id)

    if staff is None:
        raise HTTPException(status_code=404, detail="Staff member not found")

    staff.is_active = is_active
    db.commit()
    db.refresh(staff)

    return staff
