
import csv
from datetime import date
from io import StringIO

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session

from app.database import get_db
from app.core.dependencies import require_permission
from app.services.bill_access_service import assigned_workflow_unit_ids, is_system_wide_bill_viewer, staff_role_codes

from app.schemas.report import (
    ReportSummary,
    DepartmentReport,
    WorkflowUnitReport,
)

from app.services.report_service import (
    get_report_summary,
    get_department_report,
    get_workflow_unit_report,
    get_bill_report,
)


router = APIRouter(
    prefix="/api/reports",
    tags=["Reports & Exports"],
)


def validate_dates(
    from_date: date | None,
    to_date: date | None,
):
    if from_date and to_date and from_date > to_date:
        raise HTTPException(
            status_code=400,
            detail="From date cannot be later than to date.",
        )


@router.get("/summary", response_model=ReportSummary)
def report_summary(
    from_date: date | None = None,
    to_date: date | None = None,
    db: Session = Depends(get_db),
    current_staff=Depends(require_permission("reports.view")),
):
    validate_dates(from_date, to_date)

    scope = None if is_system_wide_bill_viewer(db, current_staff) else assigned_workflow_unit_ids(db, current_staff.id, staff_role_codes(current_staff))
    return get_report_summary(db, from_date, to_date, scope)


@router.get(
    "/departments",
    response_model=list[DepartmentReport],
)
def department_report(
    from_date: date | None = None,
    to_date: date | None = None,
    db: Session = Depends(get_db),
    current_staff=Depends(require_permission("reports.view")),
):
    validate_dates(from_date, to_date)

    scope = None if is_system_wide_bill_viewer(db, current_staff) else assigned_workflow_unit_ids(db, current_staff.id, staff_role_codes(current_staff))
    return get_department_report(db, from_date, to_date, scope)


@router.get(
    "/workflow-units",
    response_model=list[WorkflowUnitReport],
)
def workflow_unit_report(
    from_date: date | None = None,
    to_date: date | None = None,
    db: Session = Depends(get_db),
    current_staff=Depends(require_permission("reports.view")),
):
    validate_dates(from_date, to_date)

    scope = None if is_system_wide_bill_viewer(db, current_staff) else assigned_workflow_unit_ids(db, current_staff.id, staff_role_codes(current_staff))
    return get_workflow_unit_report(db, from_date, to_date, scope)


@router.get("/bills/export")
def export_bill_report(
    from_date: date | None = None,
    to_date: date | None = None,
    db: Session = Depends(get_db),
    current_staff=Depends(require_permission("reports.view")),
):
    validate_dates(from_date, to_date)

    scope = None if is_system_wide_bill_viewer(db, current_staff) else assigned_workflow_unit_ids(db, current_staff.id, staff_role_codes(current_staff))
    bills = get_bill_report(db, from_date, to_date, scope)

    output = StringIO()
    writer = csv.writer(output)

    writer.writerow([
        "Bill ID",
        "Tracking Reference",
        "Vendor Invoice Number",
        "Department",
        "Current Workflow Unit",
        "Status",
        "Bill Date",
        "Amount",
        "Currency",
        "Registered At",
    ])

    for bill in bills:
        writer.writerow([
            bill["id"],
            bill["tracking_reference"],
            bill["vendor_invoice_number"],
            bill["department_name"],
            bill["workflow_unit_name"],
            bill["current_status"],
            bill["bill_date"],
            bill["amount"],
            bill["currency"],
            bill["registered_at"],
        ])

    output.seek(0)

    return StreamingResponse(
        iter([output.getvalue()]),
        media_type="text/csv",
        headers={
            "Content-Disposition": (
                "attachment; filename=voc_port_bill_report.csv"
            )
        },
    )
