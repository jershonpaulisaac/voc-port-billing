
from getpass import getpass

from sqlalchemy import select

from app.database import SessionLocal
from app.models import StaffUser, Role
from app.core.security import hash_password


def create_admin():
    db = SessionLocal()

    try:
        print("\nVOC Port - Initial Administrator Setup\n")

        employee_code = input("Employee code: ").strip()
        full_name = input("Full name: ").strip()
        username = input("Username: ").strip()
        email = input("Email (optional): ").strip() or None

        if not employee_code or not full_name or not username:
            print("Employee code, name and username are required.")
            return

        password = getpass("Create password (minimum 12 characters): ")
        confirm_password = getpass("Confirm password: ")

        if len(password) < 12:
            print("Password must contain at least 12 characters.")
            return

        if password != confirm_password:
            print("Passwords do not match.")
            return

        existing = db.scalar(
            select(StaffUser).where(
                (StaffUser.username == username)
                | (StaffUser.employee_code == employee_code)
            )
        )

        if existing:
            print("An account with this username or employee code already exists.")
            return

        admin_role = db.scalar(
            select(Role).where(Role.code == "ADMIN")
        )

        if admin_role is None:
            print("ADMIN role not found. Run the seed script first.")
            return

        admin = StaffUser(
            employee_code=employee_code,
            full_name=full_name,
            username=username,
            email=email,
            password_hash=hash_password(password),
            is_active=True
        )

        admin.roles.append(admin_role)

        db.add(admin)
        db.commit()

        print("\nAdministrator account created successfully!")
        print("Username:", username)
        print("Role: ADMIN")

    except Exception:
        db.rollback()
        raise

    finally:
        db.close()


if __name__ == "__main__":
    create_admin()
