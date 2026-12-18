
from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.core.dependencies import get_current_staff, require_permission

from app.schemas.staff import (
    StaffCreate,
    StaffResponse,
    StaffRoleAssignment,
    StaffUnitAssignmentCreate,
    StaffStatusUpdate,
)

from app.services.staff_service import (
    create_staff,
    get_staff_members,
    assign_staff_roles,
    assign_staff_to_unit,
    update_staff_status,
)

from app.models.staff_unit_assignment import StaffUnitAssignment
from app.schemas.workflow_unit import WorkflowUnitResponse


router = APIRouter(
    prefix="/api/staff",
    tags=["Staff Management"],
)


@router.post("/", response_model=StaffResponse, status_code=status.HTTP_201_CREATED)
def create_staff_account(
    staff_data: StaffCreate,
    db: Session = Depends(get_db),
    current_staff=Depends(require_permission("users.manage")),
):
    return create_staff(db, staff_data)


@router.get("/", response_model=list[StaffResponse])
def list_staff(
    search: str | None = None,
    skip: int = Query(default=0, ge=0),
    limit: int = Query(default=20, ge=1, le=100),
    db: Session = Depends(get_db),
    current_staff=Depends(require_permission("users.manage")),
):
    return get_staff_members(db, search, skip, limit)


@router.patch("/{staff_id}/roles", response_model=StaffResponse)
def update_staff_roles(
    staff_id: int,
    role_data: StaffRoleAssignment,
    db: Session = Depends(get_db),
    current_staff=Depends(require_permission("users.manage")),
):
    return assign_staff_roles(db, staff_id, role_data.role_ids)


@router.post("/{staff_id}/units", status_code=status.HTTP_201_CREATED)
def assign_staff_unit(
    staff_id: int,
    assignment_data: StaffUnitAssignmentCreate,
    db: Session = Depends(get_db),
    current_staff=Depends(require_permission("users.manage")),
):
    assignment = assign_staff_to_unit(
        db,
        staff_id,
        assignment_data.workflow_unit_id,
    )

    return {
        "message": "Staff assigned to workflow unit successfully",
        "assignment_id": assignment.id,
        "staff_id": assignment.staff_id,
        "workflow_unit_id": assignment.workflow_unit_id,
        "assigned_at": assignment.assigned_at,
    }


@router.get("/{staff_id}/units")
def get_staff_units(
    staff_id: int,
    db: Session = Depends(get_db),
    current_staff=Depends(require_permission("users.manage")),
):
    assignments = (
        db.query(StaffUnitAssignment)
        .filter(StaffUnitAssignment.staff_id == staff_id)
        .all()
    )

    return [
        {
            "id": assignment.id,
            "workflow_unit_id": assignment.workflow_unit_id,
            "unit_name": assignment.workflow_unit.name,
            "assigned_at": assignment.assigned_at,
        }
        for assignment in assignments
    ]


@router.patch("/{staff_id}/status", response_model=StaffResponse)
def change_staff_status(
    staff_id: int,
    status_data: StaffStatusUpdate,
    db: Session = Depends(get_db),
    current_staff=Depends(require_permission("users.manage")),
):
    return update_staff_status(db, staff_id, status_data.is_active)
