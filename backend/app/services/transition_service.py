
from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session
from sqlalchemy.exc import IntegrityError

from app.models.permitted_transition import PermittedTransition
from app.models.workflow_unit import WorkflowUnit
from app.schemas.transition import TransitionCreate

def create_transition(
    db: Session,
    transition_data: TransitionCreate,
):
    if transition_data.source_unit_id == transition_data.target_unit_id:
        raise HTTPException(
            status_code=400,
            detail="Source and target workflow units cannot be the same",
        )

    source_unit = db.scalar(
        select(WorkflowUnit).where(
            WorkflowUnit.id == transition_data.source_unit_id,
            WorkflowUnit.is_active.is_(True),
        )
    )

    target_unit = db.scalar(
        select(WorkflowUnit).where(
            WorkflowUnit.id == transition_data.target_unit_id,
            WorkflowUnit.is_active.is_(True),
        )
    )

    if not source_unit or not target_unit:
        raise HTTPException(
            status_code=404,
            detail="One or both active workflow units were not found",
        )

    if source_unit.code == "UNIT-DAK" and target_unit.code == "UNIT-CASH":
        raise HTTPException(
            status_code=400,
            detail="DAK cannot forward bills directly to Cash.",
        )

    existing = db.scalar(
        select(PermittedTransition).where(
            PermittedTransition.source_unit_id == transition_data.source_unit_id,
            PermittedTransition.target_unit_id == transition_data.target_unit_id,
            PermittedTransition.source_status == transition_data.source_status,
            PermittedTransition.target_status == transition_data.target_status,
        )
    )

    if existing:
        raise HTTPException(
            status_code=409,
            detail="This workflow transition already exists",
        )

    transition = PermittedTransition(
        source_unit_id=transition_data.source_unit_id,
        target_unit_id=transition_data.target_unit_id,
        source_status=transition_data.source_status,
        target_status=transition_data.target_status,
        requires_remark=transition_data.requires_remark,
    )

    try:
        db.add(transition)
        db.commit()
        db.refresh(transition)
        return transition

    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=409,
            detail="Workflow transition already exists",
        )

def get_transitions(db: Session, active_only: bool = True):
    query = select(PermittedTransition)

    if active_only:
        query = query.where(PermittedTransition.is_active.is_(True))

    query = query.order_by(PermittedTransition.id.asc())

    return list(db.scalars(query).all())

def update_transition_status(
    db: Session,
    transition_id: int,
    is_active: bool,
):
    transition = db.get(PermittedTransition, transition_id)

    if transition is None:
        raise HTTPException(
            status_code=404,
            detail="Workflow transition not found",
        )

    if is_active:
        source_unit = db.get(WorkflowUnit, transition.source_unit_id)
        target_unit = db.get(WorkflowUnit, transition.target_unit_id)
        if source_unit and target_unit and source_unit.code == "UNIT-DAK" and target_unit.code == "UNIT-CASH":
            raise HTTPException(
                status_code=400,
                detail="DAK cannot forward bills directly to Cash.",
            )

    transition.is_active = is_active

    db.commit()
    db.refresh(transition)

    return transition
