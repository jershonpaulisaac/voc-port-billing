from fastapi import HTTPException
from sqlalchemy import select, or_
from sqlalchemy.orm import Session
from sqlalchemy.exc import IntegrityError

from app.models.vendor import Vendor
from app.schemas.vendor import VendorCreate, VendorUpdate
from app.core.security import hash_password


def create_vendor(db: Session, vendor_data: VendorCreate) -> Vendor:
    existing_vendor = db.scalar(
        select(Vendor).where(
            Vendor.company_code == vendor_data.company_code.strip()
        )
    )

    if existing_vendor:
        raise HTTPException(
            status_code=409,
            detail="Vendor company code already exists",
        )

    vendor = Vendor(
        company_code=vendor_data.company_code.strip(),
        company_name=vendor_data.company_name.strip(),
        contact_person=vendor_data.contact_person,
        email=str(vendor_data.email) if vendor_data.email else None,
        phone=vendor_data.phone,
        password_hash=hash_password(vendor_data.password),
    )

    try:
        db.add(vendor)
        db.commit()
        db.refresh(vendor)
        return vendor

    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=409,
            detail="Vendor company code already exists",
        )


def get_vendors(
    db: Session,
    search: str | None = None,
    skip: int = 0,
    limit: int = 20,
):
    query = select(Vendor)

    if search:
        search_term = f"%{search.strip()}%"
        query = query.where(
            or_(
                Vendor.company_name.ilike(search_term),
                Vendor.company_code.ilike(search_term),
            )
        )

    query = query.order_by(Vendor.company_name.asc())
    query = query.offset(skip).limit(limit)

    return list(db.scalars(query).all())


def update_vendor(
    db: Session,
    vendor_id: int,
    vendor_data: VendorUpdate,
) -> Vendor:
    vendor = db.get(Vendor, vendor_id)

    if vendor is None:
        raise HTTPException(
            status_code=404,
            detail="Vendor not found",
        )

    updates = vendor_data.model_dump(exclude_unset=True)

    for field, value in updates.items():
        if field == "company_name":
            value = value.strip()

            if len(value) < 2:
                raise HTTPException(
                    status_code=422,
                    detail="Company name must contain at least 2 non-space characters",
                )

        elif field in ("contact_person", "phone"):
            value = value.strip() if value else None

        elif field == "email":
            value = str(value) if value else None

        setattr(vendor, field, value)

    try:
        db.commit()
        db.refresh(vendor)
        return vendor

    except Exception:
        db.rollback()
        raise


def update_vendor_status(
    db: Session,
    vendor_id: int,
    is_active: bool,
) -> Vendor:
    vendor = db.get(Vendor, vendor_id)

    if vendor is None:
        raise HTTPException(
            status_code=404,
            detail="Vendor not found",
        )

    vendor.is_active = is_active

    db.commit()
    db.refresh(vendor)

    return vendor
