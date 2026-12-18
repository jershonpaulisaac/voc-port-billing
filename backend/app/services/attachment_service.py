
from pathlib import Path
from uuid import uuid4

from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import Bill, BillAttachment


UPLOAD_DIRECTORY = (
    Path(__file__).resolve().parents[2] / "uploads" / "bills"
)

MAX_FILE_SIZE = 10 * 1024 * 1024

ALLOWED_FILES = {
    ".pdf": "application/pdf",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".png": "image/png",
}

FILE_SIGNATURES = {
    ".pdf": lambda data: data.startswith(b"%PDF-"),
    ".jpg": lambda data: data.startswith(b"\xff\xd8\xff"),
    ".jpeg": lambda data: data.startswith(b"\xff\xd8\xff"),
    ".png": lambda data: data.startswith(
        b"\x89PNG\r\n\x1a\n"
    ),
}


def validate_file(
    filename: str,
    content_type: str,
    file_content: bytes,
):
    if not file_content:
        raise HTTPException(
            status_code=400,
            detail="The uploaded file is empty.",
        )

    if len(file_content) > MAX_FILE_SIZE:
        raise HTTPException(
            status_code=413,
            detail="File size cannot exceed 10 MB.",
        )

    safe_name = filename.replace("\\", "/").split("/")[-1]

    if not safe_name or safe_name in {".", ".."}:
        raise HTTPException(
            status_code=400,
            detail="Invalid filename.",
        )

    extension = Path(safe_name).suffix.lower()

    expected_type = ALLOWED_FILES.get(extension)

    if expected_type is None:
        raise HTTPException(
            status_code=400,
            detail="Only PDF, JPG, JPEG and PNG files are allowed.",
        )

    if content_type != expected_type:
        raise HTTPException(
            status_code=400,
            detail="The file extension and content type do not match.",
        )

    signature_check = FILE_SIGNATURES[extension]

    if not signature_check(file_content):
        raise HTTPException(
            status_code=400,
            detail="The file content does not match its declared format.",
        )

    # Remove control characters and limit the stored display name.
    safe_name = "".join(
        char for char in safe_name
        if char.isprintable()
    ).strip()

    if not safe_name:
        raise HTTPException(
            status_code=400,
            detail="Invalid filename.",
        )

    return safe_name[:255], extension, expected_type


def create_attachment(
    db: Session,
    bill_id: int,
    staff_id: int,
    original_filename: str,
    content_type: str,
    file_content: bytes,
):
    bill = db.scalar(
        select(Bill).where(Bill.id == bill_id)
    )

    if bill is None:
        raise HTTPException(
            status_code=404,
            detail="Bill not found.",
        )

    safe_name, extension, verified_type = validate_file(
        original_filename,
        content_type,
        file_content,
    )

    stored_filename = f"{uuid4().hex}{extension}"

    UPLOAD_DIRECTORY.mkdir(
        parents=True,
        exist_ok=True,
    )

    file_path = UPLOAD_DIRECTORY / stored_filename
    relative_path = f"uploads/bills/{stored_filename}"

    try:
        # Exclusive creation prevents accidental overwriting.
        with file_path.open("xb") as uploaded_file:
            uploaded_file.write(file_content)

        attachment = BillAttachment(
            bill_id=bill_id,
            uploaded_by=staff_id,
            original_filename=safe_name,
            stored_filename=stored_filename,
            content_type=verified_type,
            file_size=len(file_content),
            storage_path=relative_path,
        )

        db.add(attachment)
        db.commit()
        db.refresh(attachment)

        return attachment

    except Exception:
        db.rollback()

        try:
            file_path.unlink(missing_ok=True)
        except OSError:
            pass

        raise


def get_bill_attachments(
    db: Session,
    bill_id: int,
):
    bill = db.scalar(
        select(Bill).where(Bill.id == bill_id)
    )

    if bill is None:
        raise HTTPException(
            status_code=404,
            detail="Bill not found.",
        )

    return db.scalars(
        select(BillAttachment)
        .where(BillAttachment.bill_id == bill_id)
        .order_by(BillAttachment.uploaded_at.desc())
    ).all()


def get_staff_attachment(
    db: Session,
    bill_id: int,
    attachment_id: int,
):
    attachment = db.scalar(
        select(BillAttachment).where(
            BillAttachment.id == attachment_id,
            BillAttachment.bill_id == bill_id,
        )
    )

    if attachment is None:
        raise HTTPException(
            status_code=404,
            detail="Attachment not found.",
        )

    return attachment


def get_vendor_attachments(
    db: Session,
    bill_id: int,
    vendor_id: int,
):
    bill = db.scalar(
        select(Bill).where(
            Bill.id == bill_id,
            Bill.vendor_id == vendor_id,
        )
    )

    if bill is None:
        raise HTTPException(
            status_code=404,
            detail="Bill not found.",
        )

    return db.scalars(
        select(BillAttachment)
        .where(BillAttachment.bill_id == bill_id)
        .order_by(BillAttachment.uploaded_at.desc())
    ).all()


def get_vendor_attachment(
    db: Session,
    bill_id: int,
    attachment_id: int,
    vendor_id: int,
):
    attachment = db.scalar(
        select(BillAttachment)
        .join(Bill, Bill.id == BillAttachment.bill_id)
        .where(
            BillAttachment.id == attachment_id,
            BillAttachment.bill_id == bill_id,
            Bill.vendor_id == vendor_id,
        )
    )

    if attachment is None:
        raise HTTPException(
            status_code=404,
            detail="Attachment not found.",
        )

    return attachment
