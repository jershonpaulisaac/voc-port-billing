
from sqlalchemy import select

from app.database import SessionLocal
from app.models import (
    Department,
    PermittedTransition,
    Permission,
    Role,
    StaffUnitAssignment,
    StaffUser,
    WorkflowUnit,
)

DEPARTMENTS = [
    ("DEP-01", "Administration"),
    ("DEP-02", "Mechanical & Electrical"),
    ("DEP-03", "Traffic"),
    ("DEP-04", "Civil"),
    ("DEP-05", "Finance"),
    ("DEP-06", "Medical"),
    ("DEP-07", "Marine"),
    ("DEP-08", "Vigilance"),
]


def ensure_dak_department_transitions(db):
    dak = db.scalar(select(WorkflowUnit).where(WorkflowUnit.code == "UNIT-DAK"))
    if dak is None:
        raise RuntimeError("UNIT-DAK is required before seeding DAK transitions.")

    department_units = list(db.scalars(
        select(WorkflowUnit).where(
            WorkflowUnit.is_active.is_(True),
            WorkflowUnit.department_id.is_not(None),
            WorkflowUnit.code.like("UNIT-DEP-%"),
        ).order_by(WorkflowUnit.code)
    ).all())

    cash = db.scalar(select(WorkflowUnit).where(WorkflowUnit.code == "UNIT-CASH"))
    if cash is not None:
        for transition in db.scalars(select(PermittedTransition).where(
            PermittedTransition.source_unit_id == dak.id,
            PermittedTransition.target_unit_id == cash.id,
            PermittedTransition.is_active.is_(True),
        )).all():
            transition.is_active = False

    templates = list(db.scalars(select(PermittedTransition).where(
        PermittedTransition.source_unit_id == dak.id,
        PermittedTransition.is_active.is_(True),
        PermittedTransition.target_unit_id != (cash.id if cash else -1),
    )).all())
    if not templates:
        raise RuntimeError(
            "An active DAK-to-department transition is required as the status template."
        )

    created = 0
    for unit in department_units:
        for template in templates:
            existing = db.scalar(select(PermittedTransition).where(
                PermittedTransition.source_unit_id == dak.id,
                PermittedTransition.target_unit_id == unit.id,
                PermittedTransition.source_status == template.source_status,
                PermittedTransition.target_status == template.target_status,
            ))
            if existing is None:
                db.add(PermittedTransition(
                    source_unit_id=dak.id,
                    target_unit_id=unit.id,
                    source_status=template.source_status,
                    target_status=template.target_status,
                    is_active=True,
                    requires_remark=template.requires_remark,
                ))
                created += 1
            elif not existing.is_active:
                existing.is_active = True

    return created


def ensure_department_finance_cash_transitions(db):
    dak = db.scalar(select(WorkflowUnit).where(WorkflowUnit.code == "UNIT-DAK"))
    finance = db.scalar(select(WorkflowUnit).where(
        WorkflowUnit.code == "UNIT-DEP-05",
        WorkflowUnit.is_active.is_(True),
    ))
    cash = db.scalar(select(WorkflowUnit).where(
        WorkflowUnit.code == "UNIT-CASH",
        WorkflowUnit.is_active.is_(True),
    ))
    if dak is None or finance is None or cash is None:
        raise RuntimeError("Active DAK, Finance, and Cash workflow units are required.")

    dak_template = db.scalar(select(PermittedTransition).where(
        PermittedTransition.source_unit_id == dak.id,
        PermittedTransition.target_unit_id == finance.id,
        PermittedTransition.is_active.is_(True),
    ))
    if dak_template is None:
        raise RuntimeError("An active DAK-to-Finance transition is required to determine the receiving status.")

    forwarded_status = dak_template.target_status
    requires_remark = dak_template.requires_remark
    department_units = list(db.scalars(select(WorkflowUnit).where(
        WorkflowUnit.is_active.is_(True),
        WorkflowUnit.department_id.is_not(None),
        WorkflowUnit.code.like("UNIT-DEP-%"),
    ).order_by(WorkflowUnit.code)).all())

    pairs = [
        (unit, finance, forwarded_status, forwarded_status, requires_remark)
        for unit in department_units
        if unit.id != finance.id
    ]
    pairs.extend(
        (finance, unit, forwarded_status, forwarded_status, requires_remark)
        for unit in department_units
        if unit.id != finance.id
    )
    pairs.append((finance, cash, forwarded_status, forwarded_status, requires_remark))
    pairs.append((cash, cash, forwarded_status, "PAID", False))

    created = 0
    for source, target, source_status, target_status, needs_remark in pairs:
        existing = db.scalar(select(PermittedTransition).where(
            PermittedTransition.source_unit_id == source.id,
            PermittedTransition.target_unit_id == target.id,
            PermittedTransition.source_status == source_status,
            PermittedTransition.target_status == target_status,
        ))
        if existing is None:
            db.add(PermittedTransition(
                source_unit_id=source.id,
                target_unit_id=target.id,
                source_status=source_status,
                target_status=target_status,
                is_active=True,
                requires_remark=needs_remark,
            ))
            created += 1
        elif not existing.is_active:
            existing.is_active = True

    return created

PERMISSIONS = [
    ("users.manage", "Manage Users"),
    ("bills.register", "Register Bills"),
    ("bills.view_all", "View All Bills"),
    ("bills.view_assigned", "View Assigned Bills"),
    ("bills.update_tracking", "Update Bill Tracking"),
    ("vendors.manage", "Manage Vendors"),
    ("reports.view", "View Reports"),
    ("workflow.manage", "Manage Workflow"),
]

ROLES = [
    ("ADMIN", "Administrator", [
        "users.manage",
        "bills.register",
        "bills.view_all",
        "bills.view_assigned",
        "bills.update_tracking",
        "vendors.manage",
        "reports.view",
        "workflow.manage",
    ]),
    ("DEPARTMENT_STAFF", "Department Staff", [
        "bills.view_assigned",
        "bills.update_tracking",
    ]),
    ("DAK_STAFF", "DAK Staff", [
        "bills.register",
        "bills.view_all",
        "bills.update_tracking",
    ]),
    ("MANAGEMENT_VIEWER", "Management Viewer", [
        "bills.view_all",
        "reports.view",
    ]),
    ("CASH_STAFF", "Cash Staff", [
        "bills.view_assigned",
        "bills.update_tracking",
    ]),
]

def seed_database():
    db = SessionLocal()

    try:
        # 1. Departments
        departments_by_code = {}

        for code, name in DEPARTMENTS:
            department = db.scalar(
                select(Department).where(Department.code == code)
            )

            if department is None:
                department = Department(
                    code=code,
                    name=name,
                    description=f"{name} department",
                )
                db.add(department)
                db.flush()
                print(f"Added department: {name}")

            departments_by_code[code] = department

        # 2. Workflow units
        workflow_units = [
            {
                "code": "UNIT-DAK",
                "name": "DAK",
                "department_id": None,
                "description": "Initial bill receiving and registration unit",
            }
        ]

        for code, name in DEPARTMENTS:
            workflow_units.append({
                "code": f"UNIT-{code}",
                "name": name,
                "department_id": departments_by_code[code].id,
                "description": f"{name} workflow unit",
            })

        workflow_units.append({
            "code": "UNIT-CASH",
            "name": "Cash",
            "department_id": None,
            "description": "Cash and payment tracking unit",
        })

        for item in workflow_units:
            unit = db.scalar(
                select(WorkflowUnit).where(
                    WorkflowUnit.code == item["code"]
                )
            )

            if unit is None:
                db.add(WorkflowUnit(**item))
                print(f"Added workflow unit: {item['name']}")

        db.flush()

        dak_transitions_created = ensure_dak_department_transitions(db)
        print(f"Ensured DAK-to-department transitions; added {dak_transitions_created}.")
        downstream_transitions_created = ensure_department_finance_cash_transitions(db)
        print(
            "Ensured department/Finance routing and Cash payment transitions; "
            f"added {downstream_transitions_created}."
        )

        # 3. Permissions
        permissions_by_code = {}

        for code, name in PERMISSIONS:
            permission = db.scalar(
                select(Permission).where(Permission.code == code)
            )

            if permission is None:
                permission = Permission(
                    code=code,
                    name=name,
                    description=f"Permission to {name.lower()}",
                )
                db.add(permission)
                db.flush()

            permissions_by_code[code] = permission

        # 4. Rename the existing Management role
        old_management = db.scalar(
            select(Role).where(Role.code == "MANAGEMENT")
        )

        if old_management is not None:
            existing_new_management = db.scalar(
                select(Role).where(Role.code == "MANAGEMENT_VIEWER")
            )

            if existing_new_management is not None:
                raise RuntimeError(
                    "Both MANAGEMENT and MANAGEMENT_VIEWER exist. "
                    "Resolve the duplicate before seeding."
                )

            old_management.code = "MANAGEMENT_VIEWER"
            old_management.name = "Management Viewer"
            print("Migrated MANAGEMENT to MANAGEMENT_VIEWER")

        db.flush()

    # 5. Get or create the five supported roles
        roles_by_code = {}

        for code, name, permission_codes in ROLES:
            role = db.scalar(
                select(Role).where(Role.code == code)
            )

            if role is None:
                role = Role(
                    code=code,
                    name=name,
                    description=f"{name} access role",
                )
                db.add(role)
                db.flush()
                print(f"Created role: {code}")

            role.name = name
            role.description = f"{name} access role"

            # Replace permissions exactly, not append.
            role.permissions = [
                permissions_by_code[p]
                for p in permission_codes
            ]

            roles_by_code[code] = role

        db.flush()

        # 6. Migrate existing Finance Staff accounts
        old_finance = db.scalar(
            select(Role).where(Role.code == "FINANCE_STAFF")
        )

        if old_finance is not None:
            department_role = roles_by_code["DEPARTMENT_STAFF"]
            finance_unit = db.scalar(
                select(WorkflowUnit).where(
                    WorkflowUnit.code == "UNIT-DEP-05",
                    WorkflowUnit.is_active.is_(True),
                )
            )
            if finance_unit is None:
                raise RuntimeError("Active Finance workflow unit is required for role migration.")

            finance_staff_members = list(
                db.scalars(
                    select(StaffUser)
                    .join(StaffUser.roles)
                    .where(Role.id == old_finance.id)
                ).unique().all()
            )

            for staff in finance_staff_members:
                if department_role not in staff.roles:
                    staff.roles.append(department_role)

                staff.roles.remove(old_finance)
                assignments = list(db.scalars(
                    select(StaffUnitAssignment).where(
                        StaffUnitAssignment.staff_id == staff.id
                    )
                ).all())
                has_finance_assignment = any(
                    item.workflow_unit_id == finance_unit.id for item in assignments
                )
                for item in assignments:
                    if item.workflow_unit_id != finance_unit.id:
                        db.delete(item)
                if not has_finance_assignment:
                    db.add(StaffUnitAssignment(
                        staff_id=staff.id,
                        workflow_unit_id=finance_unit.id,
                    ))
                print(
                    f"Migrated staff account {staff.id} "
                    "from FINANCE_STAFF to DEPARTMENT_STAFF"
                )

            db.flush()
            db.delete(old_finance)

        # 7. Migrate DAK assignments to the distinct DAK_STAFF role.
        dak_role = roles_by_code["DAK_STAFF"]
        department_role = roles_by_code["DEPARTMENT_STAFF"]
        dak_unit = db.scalar(select(WorkflowUnit).where(
            WorkflowUnit.code == "UNIT-DAK",
            WorkflowUnit.is_active.is_(True),
        ))
        cash_unit = db.scalar(select(WorkflowUnit).where(
            WorkflowUnit.code == "UNIT-CASH",
            WorkflowUnit.is_active.is_(True),
        ))
        if dak_unit is None or cash_unit is None:
            raise RuntimeError("Active DAK and Cash workflow units are required.")

        legacy_dak_staff = list(db.scalars(
            select(StaffUser)
            .join(StaffUser.roles)
            .join(StaffUnitAssignment, StaffUnitAssignment.staff_id == StaffUser.id)
            .where(
                Role.id == department_role.id,
                StaffUnitAssignment.workflow_unit_id == dak_unit.id,
            )
        ).unique().all())
        for staff in legacy_dak_staff:
            staff.roles = [dak_role]
            assignments = list(db.scalars(select(StaffUnitAssignment).where(
                StaffUnitAssignment.staff_id == staff.id,
            )).all())
            for assignment in assignments:
                if assignment.workflow_unit_id != dak_unit.id:
                    db.delete(assignment)
            if not any(item.workflow_unit_id == dak_unit.id for item in assignments):
                db.add(StaffUnitAssignment(staff_id=staff.id, workflow_unit_id=dak_unit.id))
            print(f"Migrated DAK-assigned staff account {staff.id} to DAK_STAFF")

        db.flush()

        dak_members = list(db.scalars(
            select(StaffUser).join(StaffUser.roles).where(Role.id == dak_role.id)
        ).unique().all())
        for staff in dak_members:
            staff.roles = [dak_role]
            assignments = list(db.scalars(select(StaffUnitAssignment).where(
                StaffUnitAssignment.staff_id == staff.id,
            )).all())
            for assignment in assignments:
                if assignment.workflow_unit_id != dak_unit.id:
                    db.delete(assignment)
            if not any(item.workflow_unit_id == dak_unit.id for item in assignments):
                db.add(StaffUnitAssignment(staff_id=staff.id, workflow_unit_id=dak_unit.id))

        cash_role = roles_by_code["CASH_STAFF"]
        cash_members = list(db.scalars(
            select(StaffUser).join(StaffUser.roles).where(Role.id == cash_role.id)
        ).unique().all())
        for staff in cash_members:
            assignments = list(db.scalars(select(StaffUnitAssignment).where(
                StaffUnitAssignment.staff_id == staff.id,
            )).all())
            for assignment in assignments:
                if assignment.workflow_unit_id != cash_unit.id:
                    db.delete(assignment)
            if not any(item.workflow_unit_id == cash_unit.id for item in assignments):
                db.add(StaffUnitAssignment(staff_id=staff.id, workflow_unit_id=cash_unit.id))

        department_members = list(db.scalars(
            select(StaffUser).join(StaffUser.roles).where(Role.id == department_role.id)
        ).unique().all())
        for staff in department_members:
            assignments = list(db.scalars(select(StaffUnitAssignment).where(
                StaffUnitAssignment.staff_id == staff.id,
            ).order_by(StaffUnitAssignment.assigned_at, StaffUnitAssignment.id)).all())
            valid_department_assignments = [
                item for item in assignments
                if (db.get(WorkflowUnit, item.workflow_unit_id) is not None
                    and db.get(WorkflowUnit, item.workflow_unit_id).code.startswith("UNIT-DEP-"))
            ]
            if not valid_department_assignments:
                raise RuntimeError(
                    f"Department Staff account {staff.id} needs one normal department assignment."
                )
            keep = valid_department_assignments[0]
            for assignment in assignments:
                if assignment.id != keep.id:
                    db.delete(assignment)

        for role_code in ("ADMIN", "MANAGEMENT_VIEWER"):
            role = roles_by_code[role_code]
            members = list(db.scalars(
                select(StaffUser).join(StaffUser.roles).where(Role.id == role.id)
            ).unique().all())
            for staff in members:
                for assignment in db.scalars(select(StaffUnitAssignment).where(
                    StaffUnitAssignment.staff_id == staff.id,
                )).all():
                    db.delete(assignment)

        db.commit()

        print("\nDatabase seeding and role migration completed.")
        print("Supported roles: ADMIN, DAK_STAFF, DEPARTMENT_STAFF, "
              "MANAGEMENT_VIEWER, CASH_STAFF")

    except Exception:
        db.rollback()
        print("\nDatabase seeding failed. Changes rolled back.")
        raise

    finally:
        db.close()

if __name__ == "__main__":
    seed_database()
