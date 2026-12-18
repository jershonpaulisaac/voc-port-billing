
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.workflow_unit import WorkflowUnit


def get_workflow_units(db: Session, active_only: bool = True):
    statement = select(WorkflowUnit)

    if active_only:
        statement = statement.where(WorkflowUnit.is_active.is_(True))

    statement = statement.order_by(WorkflowUnit.id.asc())

    return db.scalars(statement).all()
