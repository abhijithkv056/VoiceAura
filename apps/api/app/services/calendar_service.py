from __future__ import annotations

from datetime import date, datetime, time, timedelta, timezone
from zoneinfo import ZoneInfo
import random
import string
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import Appointment, Business, BusinessHours, Service


def get_tz(tz_name: str) -> ZoneInfo:
    try:
        return ZoneInfo(tz_name or "Asia/Kolkata")
    except Exception:
        return ZoneInfo("Asia/Kolkata")


def normalize_phone_e164(raw: str, region: str = "IN") -> str:
    cleaned = "".join(ch for ch in (raw or "") if ch.isdigit() or ch == "+")
    if cleaned.startswith("+") and len(cleaned) >= 10:
        return cleaned
    digits = "".join(ch for ch in cleaned if ch.isdigit())
    if len(digits) == 10:
        return f"+1{digits}" if region == "US" else f"+91{digits}"
    if len(digits) == 11 and digits.startswith("1"):
        return f"+{digits}"
    if len(digits) == 12 and digits.startswith("91"):
        return f"+{digits}"
    return cleaned or ("+14155550100" if region == "US" else "+919800000000")


def generate_booking_code(db: Session) -> str:
    for _ in range(25):
        num = random.randint(1000, 9999)
        code = f"VA-{num}"
        exists = db.execute(select(Appointment.id).where(Appointment.booking_code == code)).first()
        if not exists:
            return code
    suffix = "".join(random.choices(string.ascii_uppercase + string.digits, k=5))
    return f"VA-{suffix}"


def parse_local_slot(iso_or_str: str, tz_name: str) -> datetime:
    tz = get_tz(tz_name)
    dt = datetime.fromisoformat(iso_or_str.replace("Z", "+00:00"))
    if dt.tzinfo is None:
        return dt.replace(tzinfo=tz)
    return dt.astimezone(tz)


def get_available_slots(
    db: Session,
    business: Business,
    target_date: date,
    service: Service,
    step_mins: int = 30,
) -> list[dict]:
    tz = get_tz(business.timezone)
    dow = target_date.weekday()  # 0=Mon..6=Sun
    hours = db.execute(
        select(BusinessHours).where(
            BusinessHours.business_id == business.id,
            BusinessHours.day_of_week == dow,
        )
    ).scalar_one_or_none()
    if not hours or hours.is_closed:
        return []

    oh, om = [int(x) for x in hours.open_time.split(":")]
    ch, cm = [int(x) for x in hours.close_time.split(":")]

    day_start = datetime.combine(target_date, time(oh, om), tzinfo=tz)
    day_end = datetime.combine(target_date, time(ch, cm), tzinfo=tz)
    now_local = datetime.now(tz)

    existing = db.execute(
        select(Appointment).where(
            Appointment.business_id == business.id,
            Appointment.status.in_(["confirmed", "rescheduled"]),
            Appointment.start_time < day_end.astimezone(timezone.utc),
            Appointment.end_time > day_start.astimezone(timezone.utc),
        )
    ).scalars().all()

    busy_ranges = [
        (
            a.start_time.replace(tzinfo=timezone.utc) if a.start_time.tzinfo is None else a.start_time,
            a.end_time.replace(tzinfo=timezone.utc) if a.end_time.tzinfo is None else a.end_time,
        )
        for a in existing
    ]

    duration = timedelta(minutes=max(15, service.duration_mins))
    step = timedelta(minutes=step_mins)
    slots: list[dict] = []
    cursor = day_start
    while cursor + duration <= day_end:
        slot_end = cursor + duration
        # Skip slots strictly in the past (allow buffer for same-day demo testing)
        if cursor >= now_local - timedelta(minutes=5):
            c_utc = cursor.astimezone(timezone.utc)
            e_utc = slot_end.astimezone(timezone.utc)
            conflict = any(c_utc < b_end and e_utc > b_start for b_start, b_end in busy_ranges)
            if not conflict:
                slots.append(
                    {
                        "start_time": cursor.isoformat(),
                        "end_time": slot_end.isoformat(),
                        "label": cursor.strftime("%I:%M %p").lstrip("0"),
                    }
                )
        cursor += step
    return slots


def has_slot_conflict(
    db: Session,
    business_id: int,
    start_dt: datetime,
    end_dt: datetime,
    exclude_booking_id: int | None = None,
) -> bool:
    s_utc = start_dt.astimezone(timezone.utc)
    e_utc = end_dt.astimezone(timezone.utc)
    stmt = select(Appointment).where(
        Appointment.business_id == business_id,
        Appointment.status.in_(["confirmed", "rescheduled"]),
        Appointment.start_time < e_utc,
        Appointment.end_time > s_utc,
    )
    if exclude_booking_id is not None:
        stmt = stmt.where(Appointment.id != exclude_booking_id)
    return db.execute(stmt).first() is not None


def _ics_escape(value: str) -> str:
    return (
        (value or "")
        .replace("\\", "\\\\")
        .replace(";", "\\;")
        .replace(",", "\\,")
        .replace("\n", "\\n")
    )


def generate_ics_feed(business: Business, appointments: list[Appointment]) -> str:
    lines = [
        "BEGIN:VCALENDAR",
        "VERSION:2.0",
        "PRODID:-//VoiceAura//AI Voice Receptionist//EN",
        "CALSCALE:GREGORIAN",
        "METHOD:PUBLISH",
        f"X-WR-CALNAME:{_ics_escape(business.name)} - VoiceAura",
        f"X-WR-TIMEZONE:{business.timezone}",
    ]
    now_stamp = datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%SZ")
    for appt in appointments:
        if appt.status == "cancelled":
            continue
        s = appt.start_time if appt.start_time.tzinfo else appt.start_time.replace(tzinfo=timezone.utc)
        e = appt.end_time if appt.end_time.tzinfo else appt.end_time.replace(tzinfo=timezone.utc)
        s_utc = s.astimezone(timezone.utc).strftime("%Y%m%dT%H%M%SZ")
        e_utc = e.astimezone(timezone.utc).strftime("%Y%m%dT%H%M%SZ")
        service_name = appt.service.name if appt.service else "Appointment"
        summary = f"{service_name} - {appt.customer_name} ({appt.booking_code})"
        desc = f"Phone: {appt.customer_phone_e164}\\nStatus: {appt.status}\\nNotes: {appt.notes or '-'}"
        lines.extend(
            [
                "BEGIN:VEVENT",
                f"UID:{appt.booking_code}@voiceaura.app",
                f"DTSTAMP:{now_stamp}",
                f"DTSTART:{s_utc}",
                f"DTEND:{e_utc}",
                f"SUMMARY:{_ics_escape(summary)}",
                f"LOCATION:{_ics_escape(business.address)}",
                f"DESCRIPTION:{_ics_escape(desc)}",
                "STATUS:CONFIRMED",
                "END:VEVENT",
            ]
        )
    lines.append("END:VCALENDAR")
    return "\r\n".join(lines) + "\r\n"
