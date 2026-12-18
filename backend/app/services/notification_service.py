
from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.notification import Notification

def create_notification(
    db: Session,
    title: str,
    message: str,
    recipient_type: str,
    staff_id: int | None = None,
    vendor_id: int | None = None,
):
    if recipient_type == "STAFF":
        if staff_id is None or vendor_id is not None:
            raise ValueError("A staff notification requires only staff_id")

    elif recipient_type == "VENDOR":
        if vendor_id is None or staff_id is not None:
            raise ValueError("A vendor notification requires only vendor_id")

    else:
        raise ValueError("Invalid notification recipient type")

    notification = Notification(
        recipient_type=recipient_type,
        staff_id=staff_id,
        vendor_id=vendor_id,
        title=title,
        message=message,
    )

    db.add(notification)
    db.flush()

    return notification

def get_staff_notifications(
    db: Session,
    staff_id: int,
    skip: int = 0,
    limit: int = 20,
):
    query = (
        select(Notification)
        .where(
            Notification.staff_id == staff_id,
            Notification.recipient_type == "STAFF",
        )
        .order_by(Notification.created_at.desc())
        .offset(skip)
        .limit(limit)
    )

    return list(db.scalars(query).all())

def get_vendor_notifications(
    db: Session,
    vendor_id: int,
    skip: int = 0,
    limit: int = 20,
):
    query = (
        select(Notification)
        .where(
            Notification.vendor_id == vendor_id,
            Notification.recipient_type == "VENDOR",
        )
        .order_by(Notification.created_at.desc())
        .offset(skip)
        .limit(limit)
    )

    return list(db.scalars(query).all())

def mark_notification_read(
    db: Session,
    notification_id: int,
    recipient_type: str,
    recipient_id: int,
):
    recipient_column = (
        Notification.staff_id
        if recipient_type == "STAFF"
        else Notification.vendor_id
    )

    notification = db.scalar(
        select(Notification).where(
            Notification.id == notification_id,
            Notification.recipient_type == recipient_type,
            recipient_column == recipient_id,
        )
    )

    if notification is None:
        raise HTTPException(
            status_code=404,
            detail="Notification not found",
        )

    notification.is_read = True
    db.commit()
    db.refresh(notification)

    return notification