
from sqlalchemy import (
    String,
    Boolean,
    ForeignKey,
    DateTime,
    Text,
    CheckConstraint,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base

class Notification(Base):
    __tablename__ = "notifications"

    __table_args__ = (
        CheckConstraint(
            """
            (
                recipient_type = 'STAFF'
                AND staff_id IS NOT NULL
                AND vendor_id IS NULL
            )
            OR
            (
                recipient_type = 'VENDOR'
                AND vendor_id IS NOT NULL
                AND staff_id IS NULL
            )
            """,
            name="ck_notification_recipient",
        ),
    )

    id: Mapped[int] = mapped_column(primary_key=True)

    recipient_type: Mapped[str] = mapped_column(
        String(10), nullable=False
    )

    staff_id: Mapped[int | None] = mapped_column(
        ForeignKey("staff_users.id", ondelete="CASCADE"),
        nullable=True,
        index=True,
    )

    vendor_id: Mapped[int | None] = mapped_column(
        ForeignKey("vendors.id", ondelete="CASCADE"),
        nullable=True,
        index=True,
    )

    title: Mapped[str] = mapped_column(
        String(200), nullable=False
    )

    message: Mapped[str] = mapped_column(
        Text, nullable=False
    )

    is_read: Mapped[bool] = mapped_column(
        Boolean, default=False, nullable=False
    )

    created_at: Mapped[DateTime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False,
    )