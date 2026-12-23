
from pathlib import Path

from fastapi import (
    APIRouter,
    Depends,
    File,
    HTTPException,
    UploadFile,
    status,
)
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session

from app.database import get_db
from app.core.dependencies import (
    get_current_vendor,
    get_current_staff,
    require_permission,
)
from app.services.bill_access_service import get_viewable_bill, require_bill_action_access
from app.schemas.attachment import AttachmentResponse
from app.services.attachment_service import (
    create_attachment,
    get_bill_attachments,
    get_staff_attachment,
    get_vendor_attachments,
    get_vendor_attachment,
    MAX_FILE_SIZE,
    UPLOAD_DIRECTORY,
)


router = APIRouter(
    prefix="/api/attachments",
    tags=["Bill Attachments"],
)


def resolve_attachment_path(storage_path: str) -> Path:
    """
    Resolve a stored attachment path safely inside
    the configured bill upload directory.
    """
    filename = Path(storage_path).name

    if not filename or filename != storage_path.replace("\\", "/").split("/")[-1]:
        raise HTTPException(
            status_code=400,
            detail="Invalid attachment storage path.",
        )

    base_directory = UPLOAD_DIRECTORY.resolve()
    file_path = (base_directory / filename).resolve()

    if file_path.parent != base_directory:
        raise HTTPException(
            status_code=400,
            detail="Invalid attachment storage path.",
        )

    if not file_path.is_file():
        raise HTTPException(
            status_code=404,
            detail="Stored file is missing.",
        )

    return file_path


@router.post(
    "/bills/{bill_id}",
    response_model=AttachmentResponse,
    status_code=status.HTTP_201_CREATED,
)
async def upload_bill_attachment(
    bill_id: int,
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_staff=Depends(get_current_staff),
):
    try:
        bill = get_viewable_bill(db, bill_id, current_staff)
        require_bill_action_access(db, bill, current_staff)
        content = await file.read(MAX_FILE_SIZE + 1)

        if len(content) > MAX_FILE_SIZE:
            raise HTTPException(
                status_code=413,
                detail="File size cannot exceed 10 MB.",
            )

        return create_attachment(
            db=db,
            bill_id=bill_id,
            staff_id=current_staff.id,
            original_filename=file.filename or "uploaded-file",
            content_type=file.content_type or "",
            file_content=content,
        )

    finally:
        await file.close()


@router.get(
    "/bills/{bill_id}",
    response_model=list[AttachmentResponse],
)
def list_bill_attachments(
    bill_id: int,
    db: Session = Depends(get_db),
    current_staff=Depends(get_current_staff),
):
    get_viewable_bill(db, bill_id, current_staff)
    return get_bill_attachments(db, bill_id)


@router.get(
    "/bills/{bill_id}/{attachment_id}/download"
)
def download_staff_attachment(
    bill_id: int,
    attachment_id: int,
    db: Session = Depends(get_db),
    current_staff=Depends(get_current_staff),
):
    get_viewable_bill(db, bill_id, current_staff)
    attachment = get_staff_attachment(
        db, bill_id, attachment_id
    )

    file_path = resolve_attachment_path(
        attachment.storage_path
    )

    return FileResponse(
        path=file_path,
        media_type=attachment.content_type,
        filename=attachment.original_filename,
    )


@router.get(
    "/vendor/my/bills/{bill_id}",
    response_model=list[AttachmentResponse],
)
def list_vendor_bill_attachments(
    bill_id: int,
    db: Session = Depends(get_db),
    current_vendor=Depends(get_current_vendor),
):
    return get_vendor_attachments(
        db, bill_id, current_vendor.id
    )


@router.get(
    "/vendor/my/bills/{bill_id}/{attachment_id}/download"
)
def download_vendor_attachment(
    bill_id: int,
    attachment_id: int,
    db: Session = Depends(get_db),
    current_vendor=Depends(get_current_vendor),
):
    attachment = get_vendor_attachment(
        db,
        bill_id,
        attachment_id,
        current_vendor.id,
    )

    file_path = resolve_attachment_path(
        attachment.storage_path
    )

    return FileResponse(
        path=file_path,
        media_type=attachment.content_type,
        filename=attachment.original_filename,
    )
