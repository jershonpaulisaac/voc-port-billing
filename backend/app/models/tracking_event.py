
from datetime import datetime

from sqlalchemy import (
    String,
    Text,
    DateTime,
    ForeignKey,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base


class TrackingEvent(Base):
    __tablename__ = "tracking_events"

    id: Mapped[int] = mapped_column(primary_key=True)

    bill_id: Mapped[int] = mapped_column(
        ForeignKey("bills.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )

    previous_workflow_unit_id: Mapped[int | None] = mapped_column(
        ForeignKey("workflow_units.id", ondelete="RESTRICT"),
        nullable=True,
    )

    new_workflow_unit_id: Mapped[int] = mapped_column(
        ForeignKey("workflow_units.id", ondelete="RESTRICT"),
        nullable=False,
    )

    previous_status: Mapped[str | None] = mapped_column(
        String(50), nullable=True
    )

    new_status: Mapped[str] = mapped_column(
        String(50), nullable=False
    )

    event_type: Mapped[str] = mapped_column(
        String(50), nullable=False
    )

    actor_id: Mapped[int] = mapped_column(
        ForeignKey("staff_users.id", ondelete="RESTRICT"),
        nullable=False,
    )

    vendor_visible_remark: Mapped[str | None] = mapped_column(
        Text, nullable=True
    )

    internal_remark: Mapped[str | None] = mapped_column(
        Text, nullable=True
    )

    event_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False,
        index=True,
    )

    bill = relationship(
        "Bill",
        back_populates="tracking_events",
    )

    previous_workflow_unit = relationship(
        "WorkflowUnit",
        foreign_keys=[previous_workflow_unit_id],
    )

    new_workflow_unit = relationship(
        "WorkflowUnit",
        foreign_keys=[new_workflow_unit_id],
    )

    actor = relationship("StaffUser")
