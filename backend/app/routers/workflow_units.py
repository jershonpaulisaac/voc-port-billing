
from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.database import get_db
from app.core.dependencies import get_current_staff
from app.models.staff_user import StaffUser
from app.schemas.workflow_unit import WorkflowUnitResponse
from app.services.workflow_unit_service import get_workflow_units

router = APIRouter(
    prefix="/api/workflow-units",
    tags=["Workflow Units"]
)

@router.get("/", response_model=list[WorkflowUnitResponse])
def list_workflow_units(
    active_only: bool = Query(default=True),
    db: Session = Depends(get_db),
    current_staff: StaffUser = Depends(get_current_staff),
):
    return get_workflow_units(db, active_only=active_only)