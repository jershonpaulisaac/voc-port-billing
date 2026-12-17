
from datetime import datetime

from sqlalchemy import String, Boolean, DateTime, func
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base


class Vendor(Base):
    __tablename__ = "vendors"

    id: Mapped[int] = mapped_column(primary_key=True)

    company_code: Mapped[str] = mapped_column(
        String(50), unique=True, nullable=False, index=True
    )

    company_name: Mapped[str] = mapped_column(
        String(200), nullable=False
    )

    contact_person: Mapped[str | None] = mapped_column(
        String(150), nullable=True
    )

    email: Mapped[str | None] = mapped_column(
        String(255), nullable=True
    )

    phone: Mapped[str | None] = mapped_column(
        String(20), nullable=True
    )

    password_hash: Mapped[str] = mapped_column(
        String(255), nullable=False
    )

    is_active: Mapped[bool] = mapped_column(
        Boolean, default=True, nullable=False
    )

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False
    )
