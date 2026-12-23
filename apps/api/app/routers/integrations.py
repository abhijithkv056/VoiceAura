from fastapi import APIRouter, Depends, Response
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.auth import get_current_user
from app.config import get_settings
from app.db import get_db
from app.models import Business, NotificationOutbox, User
from app.schemas import NotificationOutboxOut

router = APIRouter(tags=["integrations"])


@router.get("/api/integrations/status")
def integrations_status(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    settings = get_settings()
    b = db.get(Business, user.business_id)
    return {
        "llm_provider": settings.resolved_llm_mode,
        "gemini_configured": bool(settings.gemini_api_key),
        "openai_configured": bool(settings.openai_api_key),
        "groq_configured": bool(settings.groq_api_key),
        "sarvam_configured": bool(settings.sarvam_api_key),
        "plivo_configured": bool(settings.plivo_auth_id and settings.plivo_auth_token),
        "plivo_phone_number": settings.plivo_phone_number or None,
        "plivo_webhook_url": f"{settings.public_api_url}/api/telephony/plivo/answer",
        "google_calendar_enabled": settings.google_calendar_enabled,
        "ics_feed_url": f"{settings.public_api_url}/api/calendar/{b.slug}.ics?token={b.ics_token}",
        "notification_provider": settings.notification_provider,
    }


@router.get("/api/integrations/outbox", response_model=list[NotificationOutboxOut])
def notification_outbox(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    rows = db.execute(
        select(NotificationOutbox)
        .where(NotificationOutbox.business_id == user.business_id)
        .order_by(NotificationOutbox.created_at.desc())
        .limit(50)
    ).scalars().all()
    return [NotificationOutboxOut.model_validate(r) for r in rows]


@router.post("/api/telephony/plivo/answer")
@router.get("/api/telephony/plivo/answer")
def plivo_answer_xml():
    """Returns Plivo XML instructing Plivo to stream inbound 8kHz audio to our WebSocket."""
    settings = get_settings()
    wss_url = settings.plivo_stream_wss_url
    xml = f"""<?xml version="1.0" encoding="UTF-8"?>
<Response>
    <Stream bidirectional="true" keepCallAlive="true" contentType="audio/x-mulaw;rate=8000">{wss_url}</Stream>
</Response>"""
    return Response(content=xml, media_type="application/xml")
