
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

    roles = list(
        db.scalars(
            select(Role).where(Role.id.in_(staff_data.role_ids))
        ).all()
    )

    if len(roles) != len(set(staff_data.role_ids)):
        raise HTTPException(
            status_code=404,
            detail="One or more role IDs were not found",
        )

    staff = StaffUser(
        employee_code=staff_data.employee_code.strip(),
        full_name=staff_data.full_name.strip(),
        username=staff_data.username.strip(),
        email=str(staff_data.email) if staff_data.email else None,
        password_hash=hash_password(staff_data.password),
        roles=roles,
    )

    try:
        db.add(staff)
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
) -> StaffUser:

    staff = db.get(StaffUser, staff_id)

    if staff is None:
        raise HTTPException(status_code=404, detail="Staff member not found")

    roles = list(
        db.scalars(
            select(Role).where(Role.id.in_(role_ids))
        ).all()
    )

    if len(roles) != len(set(role_ids)):
        raise HTTPException(status_code=404, detail="One or more roles not found")

    staff.roles = roles
    db.commit()
    db.refresh(staff)

    return staff


def assign_staff_to_unit(
    db: Session,
    staff_id: int,
    workflow_unit_id: int,
) -> StaffUnitAssignment:

    staff = db.get(StaffUser, staff_id)

    if staff is None:
        raise HTTPException(status_code=404, detail="Staff member not found")

    unit = db.scalar(
        select(WorkflowUnit).where(
            WorkflowUnit.id == workflow_unit_id,
            WorkflowUnit.is_active.is_(True),
        )
    )

    if unit is None:
        raise HTTPException(status_code=404, detail="Active workflow unit not found")

    existing = db.scalar(
        select(StaffUnitAssignment).where(
            StaffUnitAssignment.staff_id == staff_id,
            StaffUnitAssignment.workflow_unit_id == workflow_unit_id,
        )
    )

    if existing:
        raise HTTPException(status_code=409, detail="Staff already assigned to this unit")

    assignment = StaffUnitAssignment(
        staff_id=staff_id,
        workflow_unit_id=workflow_unit_id,
    )

    db.add(assignment)
    db.commit()
    db.refresh(assignment)

    return assignment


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
