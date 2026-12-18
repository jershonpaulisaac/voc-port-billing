
from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.core.dependencies import require_permission

from app.schemas.transition import (
    TransitionCreate,
    TransitionResponse,
    TransitionStatusUpdate,
)

from app.services.transition_service import (
    create_transition,
    get_transitions,
    update_transition_status,
)

router = APIRouter(
    prefix="/api/transitions",
    tags=["Workflow Transitions"],
)

@router.post(
    "/",
    response_model=TransitionResponse,
    status_code=status.HTTP_201_CREATED,
)
def add_transition(
    transition_data: TransitionCreate,
    db: Session = Depends(get_db),
    current_staff=Depends(require_permission("workflow.manage")),
):
    return create_transition(db, transition_data)

@router.get("/", response_model=list[TransitionResponse])
def list_transitions(
    active_only: bool = Query(default=True),
    db: Session = Depends(get_db),
    current_staff=Depends(require_permission("workflow.manage")),
):
    return get_transitions(db, active_only)

@router.patch("/{transition_id}/status", response_model=TransitionResponse)
def change_transition_status(
    transition_id: int,
    status_data: TransitionStatusUpdate,
    db: Session = Depends(get_db),
    current_staff=Depends(require_permission("workflow.manage")),
):
    return update_transition_status(
        db,
        transition_id,
        status_data.is_active,
    )