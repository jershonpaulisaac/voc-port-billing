
from sqlalchemy import select

from app.database import SessionLocal
from app.models import Department, WorkflowUnit, Permission, Role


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
        "users.manage", "bills.register", "bills.view_all",
        "bills.view_assigned", "bills.update_tracking",
        "vendors.manage", "reports.view", "workflow.manage"
    ]),
    ("DAK_STAFF", "DAK Staff", [
        "bills.register", "bills.view_all",
        "bills.update_tracking", "vendors.manage"
    ]),
    ("DEPARTMENT_STAFF", "Department Staff", [
        "bills.view_assigned", "bills.update_tracking"
    ]),
    ("FINANCE_STAFF", "Finance Staff", [
        "bills.view_assigned", "bills.update_tracking",
        "reports.view"
    ]),
    ("CASH_STAFF", "Cash Staff", [
        "bills.view_assigned", "bills.update_tracking"
    ]),
    ("MANAGEMENT", "Management Viewer", [
        "bills.view_all", "reports.view"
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
                    description=f"{name} department"
                )
                db.add(department)
                db.flush()
                print(f"Added department: {name}")
            else:
                print(f"Already exists: Department {name}")

            departments_by_code[code] = department

        # 2. Workflow units
        workflow_units = [
            {
                "code": "UNIT-DAK",
                "name": "DAK",
                "department_id": None,
                "description": "Initial bill receiving and registration unit"
            }
        ]

        for code, name in DEPARTMENTS:
            workflow_units.append({
                "code": f"UNIT-{code}",
                "name": name,
                "department_id": departments_by_code[code].id,
                "description": f"{name} workflow unit"
            })

        workflow_units.append({
            "code": "UNIT-CASH",
            "name": "Cash",
            "department_id": None,
            "description": "Cash and payment tracking unit"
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
            else:
                print(f"Already exists: Workflow unit {item['name']}")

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
                    description=f"Permission to {name.lower()}"
                )
                db.add(permission)
                db.flush()
                print(f"Added permission: {code}")
            else:
                print(f"Already exists: Permission {code}")

            permissions_by_code[code] = permission

        # 4. Roles and permissions
        for code, name, permission_codes in ROLES:
            role = db.scalar(
                select(Role).where(Role.code == code)
            )

            if role is None:
                role = Role(
                    code=code,
                    name=name,
                    description=f"{name} access role"
                )
                db.add(role)
                db.flush()
                print(f"Added role: {code}")
            else:
                print(f"Already exists: Role {code}")

            for permission_code in permission_codes:
                permission = permissions_by_code[permission_code]

                if permission not in role.permissions:
                    role.permissions.append(permission)

        db.commit()
        print("\nDatabase seeding completed successfully!")

    except Exception:
        db.rollback()
        print("\nDatabase seeding failed. Changes rolled back.")
        raise

    finally:
        db.close()


if __name__ == "__main__":
    seed_database()
