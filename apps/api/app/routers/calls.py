from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import or_, select
from sqlalchemy.orm import Session, selectinload

from app.auth import get_current_user
from app.db import get_db
from app.models import Call, User
from app.schemas import CallOut

router = APIRouter(prefix="/api/calls", tags=["calls"])


@router.get("", response_model=list[CallOut])
def list_calls(
    outcome: str | None = Query(default=None),
    search: str | None = Query(default=None),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    stmt = (
        select(Call)
        .where(Call.business_id == user.business_id)
        .order_by(Call.started_at.desc())
    )
    if outcome and outcome != "all":
        stmt = stmt.where(Call.outcome == outcome)
    if search:
        like = f"%{search.strip()}%"
        stmt = stmt.where(
            or_(
                Call.caller_name.ilike(like),
                Call.caller_phone_e164.ilike(like),
                Call.summary.ilike(like),
            )
        )
    calls = db.execute(stmt).scalars().all()
    return [CallOut.model_validate(c) for c in calls]


@router.get("/{call_id}", response_model=CallOut)
def get_call(
    call_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    call = db.execute(
        select(Call)
        .options(selectinload(Call.transcripts), selectinload(Call.tool_invocations))
        .where(Call.id == call_id, Call.business_id == user.business_id)
    ).scalar_one_or_none()
    if not call:
        raise HTTPException(status_code=404, detail="Call not found")
    return CallOut.model_validate(call)


@router.post("/{call_id}/followup", response_model=CallOut)
def mark_followed_up(
    call_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    call = db.execute(
        select(Call).where(Call.id == call_id, Call.business_id == user.business_id)
    ).scalar_one_or_none()
    if not call:
        raise HTTPException(status_code=404, detail="Call not found")
    call.followed_up = True
    db.commit()
    db.refresh(call)
    return CallOut.model_validate(call)
