
from datetime import date, datetime, time, timedelta

from sqlalchemy import and_, case, func, select
from sqlalchemy.orm import Session

from app.models.bill import Bill
from app.models.department import Department
from app.models.workflow_unit import WorkflowUnit


FINAL_STATUSES = {"PAID", "CANCELLED"}


def _apply_date_filter(query, from_date=None, to_date=None):
    """
    Apply an inclusive registration-date filter.

    The end date is inclusive by using the start of the following day
    as the exclusive upper boundary.
    """
    if from_date:
        query = query.where(
            Bill.registered_at >= datetime.combine(from_date, time.min)
        )

    if to_date:
        next_day = to_date + timedelta(days=1)
        query = query.where(
            Bill.registered_at < datetime.combine(next_day, time.min)
        )

    return query


def _validate_date_range(from_date=None, to_date=None):
    """Ensure the selected date range is valid."""
    if from_date and to_date and from_date > to_date:
        raise ValueError("from_date cannot be later than to_date.")


def get_report_summary(
    db: Session,
    from_date: date | None = None,
    to_date: date | None = None,
    workflow_unit_ids: list[int] | None = None,
):
    """Return overall bill statistics for the selected period."""

    _validate_date_range(from_date, to_date)

    query = select(
        func.count(Bill.id).label("total_bills"),

        func.coalesce(
            func.sum(
                case((Bill.current_status == "REGISTERED", 1), else_=0)
            ),
            0,
        ).label("registered_bills"),

        func.coalesce(
            func.sum(
                case((Bill.current_status == "IN_PROGRESS", 1), else_=0)
            ),
            0,
        ).label("in_progress_bills"),

        func.coalesce(
            func.sum(
                case((Bill.current_status == "ON_HOLD", 1), else_=0)
            ),
            0,
        ).label("on_hold_bills"),

        func.coalesce(
            func.sum(
                case((Bill.current_status == "PAID", 1), else_=0)
            ),
            0,
        ).label("paid_bills"),

        func.coalesce(
            func.sum(Bill.amount),
            0,
        ).label("total_bill_amount"),
    )

    query = _apply_date_filter(query, from_date, to_date)
    if workflow_unit_ids is not None:
        query = query.where(Bill.current_workflow_unit_id.in_(workflow_unit_ids))

    result = db.execute(query).mappings().one()

    return dict(result)


def get_department_report(
    db: Session,
    from_date: date | None = None,
    to_date: date | None = None,
    workflow_unit_ids: list[int] | None = None,
):
    """
    Return bill counts grouped by department.

    Departments with zero bills remain in the report,
    including when a date range is selected.
    """

    _validate_date_range(from_date, to_date)

    join_condition = Bill.department_id == Department.id
    if workflow_unit_ids is not None:
        join_condition = and_(join_condition, Bill.current_workflow_unit_id.in_(workflow_unit_ids))

    date_conditions = []

    if from_date:
        date_conditions.append(
            Bill.registered_at >= datetime.combine(from_date, time.min)
        )

    if to_date:
        next_day = to_date + timedelta(days=1)
        date_conditions.append(
            Bill.registered_at < datetime.combine(next_day, time.min)
        )

    if date_conditions:
        join_condition = and_(join_condition, *date_conditions)

    query = (
        select(
            Department.id.label("department_id"),
            Department.name.label("department_name"),

            func.count(Bill.id).label("total_bills"),

            func.coalesce(
                func.sum(
                    case((Bill.current_status == "PAID", 1), else_=0)
                ),
                0,
            ).label("paid_bills"),

            func.coalesce(
                func.sum(
                    case(
                        (
                            Bill.current_status.not_in(FINAL_STATUSES),
                            1,
                        ),
                        else_=0,
                    )
                ),
                0,
            ).label("pending_bills"),
        )
        .select_from(Department)
        .outerjoin(Bill, join_condition)
        .group_by(Department.id, Department.name)
        .order_by(Department.name)
    )

    if workflow_unit_ids is not None:
        department_ids = select(WorkflowUnit.department_id).where(
            WorkflowUnit.id.in_(workflow_unit_ids), WorkflowUnit.department_id.is_not(None)
        )
        query = query.where(Department.id.in_(department_ids))

    results = db.execute(query).mappings().all()

    return [dict(row) for row in results]


def get_workflow_unit_report(
    db: Session,
    from_date: date | None = None,
    to_date: date | None = None,
    workflow_unit_ids: list[int] | None = None,
):
    """
    Return bill counts grouped by current workflow unit.

    Workflow units with zero bills remain in the report.
    """

    _validate_date_range(from_date, to_date)

    join_condition = Bill.current_workflow_unit_id == WorkflowUnit.id
    if workflow_unit_ids is not None:
        join_condition = and_(join_condition, Bill.current_workflow_unit_id.in_(workflow_unit_ids))

    date_conditions = []

    if from_date:
        date_conditions.append(
            Bill.registered_at >= datetime.combine(from_date, time.min)
        )

    if to_date:
        next_day = to_date + timedelta(days=1)
        date_conditions.append(
            Bill.registered_at < datetime.combine(next_day, time.min)
        )

    if date_conditions:
        join_condition = and_(join_condition, *date_conditions)

    query = (
        select(
            WorkflowUnit.id.label("workflow_unit_id"),
            WorkflowUnit.name.label("workflow_unit_name"),
            func.count(Bill.id).label("total_bills"),
        )
        .select_from(WorkflowUnit)
        .outerjoin(Bill, join_condition)
        .group_by(WorkflowUnit.id, WorkflowUnit.name)
        .order_by(WorkflowUnit.name)
    )

    if workflow_unit_ids is not None:
        query = query.where(WorkflowUnit.id.in_(workflow_unit_ids))

    results = db.execute(query).mappings().all()

    return [dict(row) for row in results]


def get_bill_report(
    db: Session,
    from_date: date | None = None,
    to_date: date | None = None,
    workflow_unit_ids: list[int] | None = None,
):
    """
    Return detailed bill records for CSV export.

    Includes department and current workflow-unit names
    instead of requiring users to interpret database IDs.
    """

    _validate_date_range(from_date, to_date)

    query = (
        select(
            Bill.id,
            Bill.tracking_reference,
            Bill.vendor_invoice_number,

            Department.name.label("department_name"),
            WorkflowUnit.name.label("workflow_unit_name"),

            Bill.current_status,
            Bill.bill_date,
            Bill.amount,
            Bill.currency,
            Bill.registered_at,
        )
        .join(Department, Bill.department_id == Department.id)
        .join(
            WorkflowUnit,
            Bill.current_workflow_unit_id == WorkflowUnit.id,
        )
        .order_by(Bill.registered_at.desc())
    )

    query = _apply_date_filter(query, from_date, to_date)
    if workflow_unit_ids is not None:
        query = query.where(Bill.current_workflow_unit_id.in_(workflow_unit_ids))

    results = db.execute(query).mappings().all()

    return [dict(row) for row in results]
