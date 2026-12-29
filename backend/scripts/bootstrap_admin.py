from getpass import getpass

from sqlalchemy import select, func

from app.database import SessionLocal
from app.models.staff_user import StaffUser
from app.models.role import Role
from app.core.security import hash_password


def main():
    print("VOC Port - Initial Administrator Setup")
    print("--------------------------------------")

    employee_code = input("Employee code: ").strip()
    full_name = input("Full name: ").strip()
    username = input("Username: ").strip()

    if len(employee_code) < 2:
        raise ValueError("Employee code must contain at least 2 characters.")

    if len(full_name) < 2:
        raise ValueError("Full name must contain at least 2 characters.")

    if len(username) < 3:
        raise ValueError("Username must contain at least 3 characters.")

    password = getpass("New administrator password: ")
    confirm_password = getpass("Confirm password: ")

    if password != confirm_password:
        raise ValueError("Passwords do not match.")

    if not 8 <= len(password) <= 128:
        raise ValueError("Password must contain 8 to 128 characters.")

    with SessionLocal.begin() as db:
        staff_count = db.scalar(
            select(func.count()).select_from(StaffUser)
        )

        if staff_count != 0:
            raise RuntimeError(
                "Bootstrap refused: staff accounts already exist."
            )

        admin_role = db.scalar(
            select(Role).where(Role.code == "ADMIN")
        )

        if admin_role is None:
            raise RuntimeError(
                "ADMIN role not found. Initialize reference data first."
            )

        admin = StaffUser(
            employee_code=employee_code,
            full_name=full_name,
            username=username,
            password_hash=hash_password(password),
            roles=[admin_role],
        )

        db.add(admin)
        db.flush()

        print("Administrator account created.")
        print("Account ID:", admin.id)
        print("Username:", admin.username)
        print("Assigned role: ADMIN")

    print("Transaction committed successfully.")


if __name__ == "__main__":
    main()
