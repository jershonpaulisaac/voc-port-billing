from sqlalchemy import and_, func, select
from sqlalchemy.orm import Session

from app.models import Bill, Department, WorkflowUnit


def get_dashboard_statistics(db: Session, workflow_unit_ids: list[int] | None = None):
    unit_query = (
        select(
            WorkflowUnit.code,
            WorkflowUnit.department_id,
            Department.name,
            func.count(Bill.id),
        )
        .select_from(WorkflowUnit)
        .outerjoin(Department, Department.id == WorkflowUnit.department_id)
        .outerjoin(Bill, and_(
            Bill.current_workflow_unit_id == WorkflowUnit.id,
            Bill.current_status != "CANCELLED",
        ))
        .where(WorkflowUnit.is_active.is_(True))
        .group_by(WorkflowUnit.id, WorkflowUnit.code, WorkflowUnit.department_id, Department.name)
    )
    if workflow_unit_ids is not None:
        unit_query = unit_query.where(WorkflowUnit.id.in_(workflow_unit_ids))

    total_query = select(func.count(Bill.id)).where(Bill.current_status != "CANCELLED")
    if workflow_unit_ids is not None:
        total_query = total_query.where(Bill.current_workflow_unit_id.in_(workflow_unit_ids))
    total_bills = db.scalar(total_query) or 0
    at_dak = 0
    at_departments = 0
    at_finance = 0
    at_cash = 0
    for code, department_id, department_name, count in db.execute(unit_query).all():
        if code == "UNIT-DAK":
            at_dak += count
        elif code == "UNIT-CASH":
            at_cash += count
        elif department_id is not None and (department_name or "").casefold() == "finance":
            at_finance += count
        elif department_id is not None:
            at_departments += count

    paid_query = select(func.count(Bill.id)).where(Bill.current_status == "PAID")
    hold_query = select(func.count(Bill.id)).where(Bill.current_status == "ON_HOLD")
    if workflow_unit_ids is not None:
        paid_query = paid_query.where(Bill.current_workflow_unit_id.in_(workflow_unit_ids))
        hold_query = hold_query.where(Bill.current_workflow_unit_id.in_(workflow_unit_ids))

    return {
        "total_bills": total_bills,
        "at_dak": at_dak,
        "at_departments": at_departments,
        "at_finance": at_finance,
        "at_cash": at_cash,
        "paid_bills": db.scalar(paid_query) or 0,
        "on_hold": db.scalar(hold_query) or 0,
    }


def get_recent_bills(db: Session, limit: int = 5, workflow_unit_ids: list[int] | None = None):
    statement = select(Bill).where(Bill.current_status != "CANCELLED")
    if workflow_unit_ids is not None:
        statement = statement.where(Bill.current_workflow_unit_id.in_(workflow_unit_ids))
    statement = statement.order_by(Bill.registered_at.desc(), Bill.id.desc()).limit(limit)
    return list(db.scalars(statement).all())
