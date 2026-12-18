
from getpass import getpass

from sqlalchemy import select

from app.database import SessionLocal
from app.models import Vendor
from app.core.security import hash_password


COMPANY_CODE = "DEMO-VENDOR-001"


def create_demo_vendor():
    db = SessionLocal()

    try:
        existing_vendor = db.scalar(
            select(Vendor).where(
                Vendor.company_code == COMPANY_CODE
            )
        )

        if existing_vendor:
            print("Demo vendor already exists.")
            print("Company code:", COMPANY_CODE)
            return

        password = getpass("Enter a password for the demo vendor: ")
        confirm_password = getpass("Confirm password: ")

        if len(password) < 8:
            print("Password must contain at least 8 characters.")
            return

        if password != confirm_password:
            print("Passwords do not match.")
            return

        vendor = Vendor(
            company_code=COMPANY_CODE,
            company_name="Demo Engineering Supplies Pvt Ltd",
            contact_person="Demo Contact",
            email="demo.vendor@example.com",
            phone=None,
            password_hash=hash_password(password),
            is_active=True,
        )

        db.add(vendor)
        db.commit()

        print("\nDemo vendor created successfully!")
        print("Company code:", COMPANY_CODE)
        print("Company name:", vendor.company_name)
        print("Password: The password you entered (not stored in plain text).")

    except Exception:
        db.rollback()
        raise

    finally:
        db.close()


if __name__ == "__main__":
    create_demo_vendor()
