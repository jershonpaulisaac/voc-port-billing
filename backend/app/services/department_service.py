from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.department import Department


def get_departments(db: Session, active_only: bool = True) -> list[Department]:
    statement = select(Department)

    if active_only:
        statement = statement.where(Department.is_active.is_(True))

    statement = statement.order_by(Department.id.asc())
    return list(db.scalars(statement).all())
