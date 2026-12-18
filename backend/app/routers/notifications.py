
from fastapi import APIRouter, Depends, Query

from sqlalchemy.orm import Session

from app.database import get_db
from app.core.dependencies import get_current_staff, get_current_vendor

from app.schemas.notification import NotificationResponse

from app.services.notification_service import (
    get_staff_notifications,
    get_vendor_notifications,
    mark_notification_read,
)

router = APIRouter(
    prefix="/api/notifications",
    tags=["Notifications"],
)

@router.get("/staff/my", response_model=list[NotificationResponse])
def list_staff_notifications(
    skip: int = Query(default=0, ge=0),
    limit: int = Query(default=20, ge=1, le=100),
    db: Session = Depends(get_db),
    current_staff=Depends(get_current_staff),
):
    return get_staff_notifications(
        db,
        current_staff.id,
        skip,
        limit,
    )

@router.patch(
    "/staff/my/{notification_id}/read",
    response_model=NotificationResponse,
)
def read_staff_notification(
    notification_id: int,
    db: Session = Depends(get_db),
    current_staff=Depends(get_current_staff),
):
    return mark_notification_read(
        db,
        notification_id,
        "STAFF",
        current_staff.id,
    )

@router.get("/vendor/my", response_model=list[NotificationResponse])
def list_vendor_notifications(
    skip: int = Query(default=0, ge=0),
    limit: int = Query(default=20, ge=1, le=100),
    db: Session = Depends(get_db),
    current_vendor=Depends(get_current_vendor),
):
    return get_vendor_notifications(
        db,
        current_vendor.id,
        skip,
        limit,
    )

@router.patch(
    "/vendor/my/{notification_id}/read",
    response_model=NotificationResponse,
)
def read_vendor_notification(
    notification_id: int,
    db: Session = Depends(get_db),
    current_vendor=Depends(get_current_vendor),
):
    return mark_notification_read(
        db,
        notification_id,
        "VENDOR",
        current_vendor.id,
    )