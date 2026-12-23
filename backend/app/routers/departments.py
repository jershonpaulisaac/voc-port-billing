from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.core.dependencies import get_current_staff_or_vendor
from app.database import get_db
from app.schemas.department import DepartmentResponse
from app.services.department_service import get_departments

router = APIRouter(prefix="/api/departments", tags=["Departments"])


@router.get("/", response_model=list[DepartmentResponse])
def list_departments(
    active_only: bool = Query(default=True),
    db: Session = Depends(get_db),
    current_account=Depends(get_current_staff_or_vendor),
):
    return get_departments(db, active_only=active_only)
