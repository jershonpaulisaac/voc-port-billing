
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.database import get_db
from app.core.dependencies import require_permission
from app.models.staff_user import StaffUser
from app.schemas.dashboard import DashboardResponse
from app.services.dashboard_service import (
    get_dashboard_statistics,
    get_recent_bills,
)


router = APIRouter(
    prefix="/api/dashboard",
    tags=["Dashboard"],
)


@router.get("/", response_model=DashboardResponse)
def get_staff_dashboard(
    db: Session = Depends(get_db),
    current_staff: StaffUser = Depends(
        require_permission("reports.view")
    ),
):
    return {
        "statistics": get_dashboard_statistics(db),
        "recent_bills": get_recent_bills(db),
    }
