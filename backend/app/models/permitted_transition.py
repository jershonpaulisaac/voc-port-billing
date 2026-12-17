
from sqlalchemy import (
    String,
    Boolean,
    ForeignKey,
    UniqueConstraint,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base


class PermittedTransition(Base):
    __tablename__ = "permitted_transitions"

    __table_args__ = (
        UniqueConstraint(
            "source_unit_id",
            "target_unit_id",
            "source_status",
            "target_status",
            name="uq_permitted_transition",
        ),
    )

    id: Mapped[int] = mapped_column(primary_key=True)

    source_unit_id: Mapped[int] = mapped_column(
        ForeignKey("workflow_units.id", ondelete="RESTRICT"),
        nullable=False,
    )

    target_unit_id: Mapped[int] = mapped_column(
        ForeignKey("workflow_units.id", ondelete="RESTRICT"),
        nullable=False,
    )

    source_status: Mapped[str] = mapped_column(
        String(50), nullable=False
    )

    target_status: Mapped[str] = mapped_column(
        String(50), nullable=False
    )

    is_active: Mapped[bool] = mapped_column(
        Boolean, default=True, nullable=False
    )

    requires_remark: Mapped[bool] = mapped_column(
        Boolean, default=False, nullable=False
    )

    source_unit = relationship(
        "WorkflowUnit",
        foreign_keys=[source_unit_id],
    )

    target_unit = relationship(
        "WorkflowUnit",
        foreign_keys=[target_unit_id],
    )
