
from datetime import datetime

from sqlalchemy import (
    DateTime, ForeignKey, UniqueConstraint, func
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base


class StaffUnitAssignment(Base):
    __tablename__ = "staff_unit_assignments"

    __table_args__ = (
        UniqueConstraint(
            "staff_id",
            "workflow_unit_id",
            name="uq_staff_workflow_unit"
        ),
    )

    id: Mapped[int] = mapped_column(primary_key=True)

    staff_id: Mapped[int] = mapped_column(
        ForeignKey("staff_users.id", ondelete="RESTRICT"),
        nullable=False,
        index=True
    )

    workflow_unit_id: Mapped[int] = mapped_column(
        ForeignKey("workflow_units.id", ondelete="RESTRICT"),
        nullable=False,
        index=True
    )

    assigned_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False
    )

    staff = relationship("StaffUser")
    workflow_unit = relationship("WorkflowUnit")
