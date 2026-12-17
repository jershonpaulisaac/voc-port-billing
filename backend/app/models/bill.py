
from datetime import date, datetime
from decimal import Decimal

from sqlalchemy import (
    String,
    Date,
    DateTime,
    ForeignKey,
    Numeric,
    UniqueConstraint,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base


class Bill(Base):
    __tablename__ = "bills"

    __table_args__ = (
        UniqueConstraint(
            "vendor_id",
            "vendor_invoice_number",
            name="uq_vendor_invoice_number",
        ),
    )

    id: Mapped[int] = mapped_column(primary_key=True)

    tracking_reference: Mapped[str] = mapped_column(
        String(50), unique=True, nullable=False, index=True
    )

    vendor_invoice_number: Mapped[str] = mapped_column(
        String(100), nullable=False
    )

    vendor_id: Mapped[int] = mapped_column(
        ForeignKey("vendors.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )

    department_id: Mapped[int] = mapped_column(
        ForeignKey("departments.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )

    current_workflow_unit_id: Mapped[int] = mapped_column(
        ForeignKey("workflow_units.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )

    current_status: Mapped[str] = mapped_column(
        String(50), nullable=False, index=True
    )

    bill_date: Mapped[date] = mapped_column(
        Date, nullable=False
    )

    amount: Mapped[Decimal] = mapped_column(
        Numeric(18, 2), nullable=False
    )

    currency: Mapped[str] = mapped_column(
        String(3), default="INR", nullable=False
    )

    description: Mapped[str | None] = mapped_column(
        String(1000), nullable=True
    )

    registered_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False,
    )

    created_by: Mapped[int] = mapped_column(
        ForeignKey("staff_users.id", ondelete="RESTRICT"),
        nullable=False,
    )

    vendor = relationship("Vendor")
    department = relationship("Department")
    current_workflow_unit = relationship("WorkflowUnit")
    registering_staff = relationship("StaffUser")

    tracking_events = relationship(
        "TrackingEvent",
        back_populates="bill",
        order_by="TrackingEvent.event_at",
    )
