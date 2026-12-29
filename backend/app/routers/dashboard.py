
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.database import get_db
from app.core.dependencies import get_current_staff
from app.models.staff_user import StaffUser
from app.services.bill_access_service import (
    assigned_workflow_unit_ids,
    is_system_wide_bill_viewer,
    require_bill_view_permission,
    staff_role_codes,
)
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
    current_staff: StaffUser = Depends(get_current_staff),
):
    require_bill_view_permission(current_staff)
    unit_ids = None if is_system_wide_bill_viewer(db, current_staff) else assigned_workflow_unit_ids(db, current_staff.id, staff_role_codes(current_staff))
    return {
        "statistics": get_dashboard_statistics(db, unit_ids),
        "recent_bills": get_recent_bills(db, workflow_unit_ids=unit_ids),
    }
