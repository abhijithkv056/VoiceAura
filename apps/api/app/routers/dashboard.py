from collections import Counter
from datetime import datetime, timedelta, timezone
from zoneinfo import ZoneInfo
from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.auth import get_current_user
from app.config import get_settings
from app.db import get_db
from app.models import Appointment, Business, Call, User
from app.schemas import AppointmentOut, CallOut

router = APIRouter(prefix="/api/dashboard", tags=["dashboard"])


def _appt_out(a: Appointment) -> dict:
    return AppointmentOut(
        id=a.id,
        call_id=a.call_id,
        booking_code=a.booking_code,
        service_id=a.service_id,
        service_name=a.service.name if a.service else "Service",
        staff_id=a.staff_id,
        staff_name=a.staff.name if a.staff else None,
        customer_name=a.customer_name,
        customer_phone_e164=a.customer_phone_e164,
        start_time=a.start_time,
        end_time=a.end_time,
        status=a.status,
        price_amount=a.price_amount,
        currency=a.currency,
        language=a.language,
        notes=a.notes,
        created_at=a.created_at,
    ).model_dump(mode="json")


@router.get("/summary")
def get_summary(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    settings = get_settings()
    business = db.get(Business, user.business_id)
    tz = ZoneInfo(business.timezone or "Asia/Kolkata")
    today_local = datetime.now(tz).date()

    calls = db.execute(
        select(Call).where(Call.business_id == business.id).order_by(Call.started_at.desc())
    ).scalars().all()
    appts = db.execute(
        select(Appointment)
        .where(Appointment.business_id == business.id)
        .order_by(Appointment.start_time.asc())
    ).scalars().all()

    def local_date(dt: datetime):
        d = dt if dt.tzinfo else dt.replace(tzinfo=timezone.utc)
        return d.astimezone(tz).date()

    today_calls = [c for c in calls if local_date(c.started_at) == today_local]
    confirmed_appts = [a for a in appts if a.status in ("confirmed", "rescheduled", "completed")]
    today_bookings = [a for a in confirmed_appts if local_date(a.created_at) == today_local]
    escalated_calls = [c for c in calls if c.outcome == "escalated"]
    active_calls = [c for c in calls if c.status == "active"]

    revenue_captured = sum(a.price_amount for a in confirmed_appts)
    latencies = [c.avg_latency_ms for c in calls if c.avg_latency_ms]
    avg_latency_ms = int(sum(latencies) / len(latencies)) if latencies else 610

    # 7-day trend
    daily_calls = []
    for offset in range(6, -1, -1):
        day = today_local - timedelta(days=offset)
        day_c = sum(1 for c in calls if local_date(c.started_at) == day)
        day_b = sum(1 for a in confirmed_appts if local_date(a.created_at) == day)
        daily_calls.append({"date": day.strftime("%b %d"), "calls": day_c, "bookings": day_b})

    lang_counts = Counter(c.language_detected for c in calls)
    language_breakdown = [{"language": k, "count": v} for k, v in lang_counts.most_common()]

    upcoming = [
        _appt_out(a)
        for a in confirmed_appts
        if (a.start_time if a.start_time.tzinfo else a.start_time.replace(tzinfo=timezone.utc))
        >= datetime.now(timezone.utc) - timedelta(hours=2)
    ][:6]

    return {
        "today_calls": len(today_calls),
        "total_calls": len(calls),
        "today_bookings": len(today_bookings),
        "total_confirmed_bookings": len(confirmed_appts),
        "escalated_calls": len(escalated_calls),
        "revenue_captured": revenue_captured,
        "currency": business.currency,
        "avg_latency_ms": avg_latency_ms,
        "active_calls": [CallOut.model_validate(c).model_dump(mode="json") for c in active_calls],
        "daily_calls": daily_calls,
        "language_breakdown": language_breakdown,
        "recent_calls": [CallOut.model_validate(c).model_dump(mode="json") for c in calls[:6]],
        "upcoming_bookings": upcoming,
        "runtime_mode": {
            "llm_mode": settings.resolved_llm_mode,
            "stt_mode": "sarvam" if settings.sarvam_api_key else "browser_speech_or_simulator",
            "tts_mode": "sarvam" if settings.sarvam_api_key else "browser_tts_or_expo_speech",
            "telephony_provider": "plivo",
            "sarvam_configured": bool(settings.sarvam_api_key),
            "gemini_configured": bool(settings.gemini_api_key),
            "plivo_configured": bool(settings.plivo_auth_id and settings.plivo_auth_token),
            "google_calendar_enabled": settings.google_calendar_enabled,
        },
    }
