
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy import select
from sqlalchemy.orm import Session

import jwt

from app.database import get_db
from app.models import StaffUser, Vendor
from app.core.security import decode_access_token


bearer_scheme = HTTPBearer(auto_error=False)


def get_token_payload(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme)
):
    if credentials is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required",
            headers={"WWW-Authenticate": "Bearer"}
        )

    try:
        payload = decode_access_token(credentials.credentials)

        if not payload.get("sub") or not payload.get("account_type"):
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid authentication token"
            )

        return payload

    except jwt.InvalidTokenError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired authentication token",
            headers={"WWW-Authenticate": "Bearer"}
        )


def get_current_staff(
    payload: dict = Depends(get_token_payload),
    db: Session = Depends(get_db)
) -> StaffUser:

    if payload.get("account_type") != "staff":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Staff access required"
        )

    try:
        staff_id = int(payload["sub"])
    except (ValueError, TypeError):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid staff identity"
        )

    staff = db.scalar(
        select(StaffUser).where(StaffUser.id == staff_id)
    )

    if staff is None or not staff.is_active:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Staff account not found or inactive"
        )

    return staff


def get_current_vendor(
    payload: dict = Depends(get_token_payload),
    db: Session = Depends(get_db)
) -> Vendor:

    if payload.get("account_type") != "vendor":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Vendor access required"
        )

    try:
        vendor_id = int(payload["sub"])
    except (ValueError, TypeError):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid vendor identity"
        )

    vendor = db.scalar(
        select(Vendor).where(Vendor.id == vendor_id)
    )

    if vendor is None or not vendor.is_active:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Vendor account not found or inactive"
        )

    return vendor


def get_current_staff_or_vendor(
    payload: dict = Depends(get_token_payload),
    db: Session = Depends(get_db),
):
    account_type = payload.get("account_type")
    if account_type == "staff":
        return get_current_staff(payload, db)
    if account_type == "vendor":
        return get_current_vendor(payload, db)
    raise HTTPException(
        status_code=status.HTTP_403_FORBIDDEN,
        detail="Authenticated port account required",
    )


def require_permission(permission_code: str):
    def permission_checker(
        staff: StaffUser = Depends(get_current_staff)
    ):
        has_permission = any(
            permission.code == permission_code
            for role in staff.roles
            for permission in role.permissions
        )

        if not has_permission:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="You do not have permission to perform this action"
            )

        return staff

    return permission_checker
