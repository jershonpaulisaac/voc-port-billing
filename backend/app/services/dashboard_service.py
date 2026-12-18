
from sqlalchemy import select, func
from sqlalchemy.orm import Session

from app.models import Bill, WorkflowUnit

def get_dashboard_statistics(db: Session):

    # Total number of registered bills
    total_bills = db.scalar(
        select(func.count(Bill.id))
    ) or 0

    # Count bills by their current workflow unit
    unit_counts = db.execute(
        select(
            WorkflowUnit.code,
            func.count(Bill.id)
        )
        .outerjoin(
            Bill,
            Bill.current_workflow_unit_id == WorkflowUnit.id
        )
        .where(WorkflowUnit.is_active.is_(True))
        .group_by(WorkflowUnit.code)
    ).all()

    counts = {
        code: count
        for code, count in unit_counts
    }

    return {
        "total_bills": total_bills,
        "at_dak": counts.get("UNIT-DAK", 0),
        "at_departments": sum(
            counts.get(f"UNIT-DEP-{i:02d}", 0)
            for i in range(1, 9)
            if i != 5
        ),
        "at_finance": counts.get("UNIT-DEP-05", 0),
        "at_cash": counts.get("UNIT-CASH", 0),
        "paid_bills": db.scalar(
            select(func.count(Bill.id)).where(
                Bill.current_status == "PAID"
            )
        ) or 0,
        "on_hold": db.scalar(
            select(func.count(Bill.id)).where(
                Bill.current_status == "ON_HOLD"
            )
        ) or 0,
    }

def get_recent_bills(db: Session, limit: int = 5):

    statement = (
        select(Bill)
        .order_by(Bill.registered_at.desc())
        .limit(limit)
    )

    return list(db.scalars(statement).all())