from datetime import date, timedelta, timezone
from zoneinfo import ZoneInfo
from fastapi import APIRouter, Depends, HTTPException, Query, Response
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.auth import get_current_user
from app.db import get_db
from app.models import Appointment, Business, Service, User
from app.schemas import (
    AppointmentOut,
    BookingCancel,
    BookingCreate,
    BookingReschedule,
    BookingStatusPatch,
)
from app.services.calendar_service import (
    generate_booking_code,
    generate_ics_feed,
    get_available_slots,
    has_slot_conflict,
    normalize_phone_e164,
    parse_local_slot,
)
from app.services.notifications import queue_booking_notification
from app.services.realtime import event_hub

router = APIRouter(tags=["bookings"])


def _to_out(a: Appointment) -> AppointmentOut:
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
    )


@router.get("/api/availability")
def availability(
    target_date: str = Query(..., alias="date"),
    service_id: int = Query(...),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    business = db.get(Business, user.business_id)
    service = db.execute(
        select(Service).where(Service.id == service_id, Service.business_id == business.id)
    ).scalar_one_or_none()
    if not service:
        raise HTTPException(status_code=404, detail="Service not found")
    try:
        d = date.fromisoformat(target_date)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail="Use YYYY-MM-DD date format") from exc
    return get_available_slots(db, business, d, service)


@router.get("/api/bookings", response_model=list[AppointmentOut])
def list_bookings(
    target_date: str | None = Query(default=None, alias="date"),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    business = db.get(Business, user.business_id)
    rows = db.execute(
        select(Appointment)
        .where(Appointment.business_id == business.id)
        .order_by(Appointment.start_time.asc())
    ).scalars().all()
    if target_date:
        tz = ZoneInfo(business.timezone or "Asia/Kolkata")
        try:
            d = date.fromisoformat(target_date)
            rows = [
                a for a in rows
                if (a.start_time if a.start_time.tzinfo else a.start_time.replace(tzinfo=timezone.utc))
                .astimezone(tz)
                .date()
                == d
            ]
        except ValueError:
            pass
    return [_to_out(a) for a in rows]


@router.get("/api/bookings/{booking_id}", response_model=AppointmentOut)
def get_booking(
    booking_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    appt = db.execute(
        select(Appointment).where(
            Appointment.id == booking_id, Appointment.business_id == user.business_id
        )
    ).scalar_one_or_none()
    if not appt:
        raise HTTPException(status_code=404, detail="Booking not found")
    return _to_out(appt)


@router.post("/api/bookings", response_model=AppointmentOut)
async def create_booking(
    payload: BookingCreate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    business = db.get(Business, user.business_id)
    service = db.execute(
        select(Service).where(Service.id == payload.service_id, Service.business_id == business.id)
    ).scalar_one_or_none()
    if not service:
        raise HTTPException(status_code=404, detail="Service not found")
    start_dt = parse_local_slot(payload.start_time, business.timezone)
    end_dt = start_dt + timedelta(minutes=service.duration_mins)
    if has_slot_conflict(db, business.id, start_dt, end_dt):
        raise HTTPException(status_code=409, detail="Selected slot is already booked")

    appt = Appointment(
        business_id=business.id,
        booking_code=generate_booking_code(db),
        service_id=service.id,
        staff_id=payload.staff_id,
        customer_name=payload.customer_name.strip(),
        customer_phone_e164=normalize_phone_e164(payload.customer_phone_e164, business.region),
        start_time=start_dt.astimezone(timezone.utc),
        end_time=end_dt.astimezone(timezone.utc),
        status="confirmed",
        price_amount=service.price_amount,
        currency=business.currency,
        language=payload.language,
        notes=payload.notes,
    )
    db.add(appt)
    db.flush()
    queue_booking_notification(db, business, appt, "booking_confirmed")
    db.commit()
    db.refresh(appt)
    out = _to_out(appt)
    await event_hub.broadcast(business.id, "booking.created", out.model_dump(mode="json"))
    return out


@router.patch("/api/bookings/{booking_id}", response_model=AppointmentOut)
async def update_booking_status(
    booking_id: int,
    payload: BookingStatusPatch,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    appt = db.execute(
        select(Appointment).where(
            Appointment.id == booking_id, Appointment.business_id == user.business_id
        )
    ).scalar_one_or_none()
    if not appt:
        raise HTTPException(status_code=404, detail="Booking not found")
    appt.status = payload.status
    db.commit()
    db.refresh(appt)
    out = _to_out(appt)
    await event_hub.broadcast(user.business_id, "booking.updated", out.model_dump(mode="json"))
    return out


@router.post("/api/bookings/{booking_id}/reschedule", response_model=AppointmentOut)
async def reschedule_booking(
    booking_id: int,
    payload: BookingReschedule,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    business = db.get(Business, user.business_id)
    appt = db.execute(
        select(Appointment).where(
            Appointment.id == booking_id, Appointment.business_id == business.id
        )
    ).scalar_one_or_none()
    if not appt:
        raise HTTPException(status_code=404, detail="Booking not found")
    dur = appt.service.duration_mins if appt.service else 30
    new_start = parse_local_slot(payload.new_start_time, business.timezone)
    new_end = new_start + timedelta(minutes=dur)
    if has_slot_conflict(db, business.id, new_start, new_end, exclude_booking_id=appt.id):
        raise HTTPException(status_code=409, detail="Requested new slot conflicts with another booking")

    appt.start_time = new_start.astimezone(timezone.utc)
    appt.end_time = new_end.astimezone(timezone.utc)
    appt.status = "rescheduled"
    queue_booking_notification(db, business, appt, "booking_rescheduled")
    db.commit()
    db.refresh(appt)
    out = _to_out(appt)
    await event_hub.broadcast(business.id, "booking.updated", out.model_dump(mode="json"))
    return out


@router.post("/api/bookings/{booking_id}/cancel", response_model=AppointmentOut)
async def cancel_booking(
    booking_id: int,
    payload: BookingCancel,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    business = db.get(Business, user.business_id)
    appt = db.execute(
        select(Appointment).where(
            Appointment.id == booking_id, Appointment.business_id == business.id
        )
    ).scalar_one_or_none()
    if not appt:
        raise HTTPException(status_code=404, detail="Booking not found")
    appt.status = "cancelled"
    if payload.reason:
        appt.notes = f"{appt.notes} | Cancelled: {payload.reason}".strip(" |")
    queue_booking_notification(db, business, appt, "booking_cancelled")
    db.commit()
    db.refresh(appt)
    out = _to_out(appt)
    await event_hub.broadcast(business.id, "booking.updated", out.model_dump(mode="json"))
    return out


@router.get("/api/calendar/{business_slug}.ics")
def calendar_ics_feed(
    business_slug: str,
    token: str = Query(...),
    db: Session = Depends(get_db),
):
    business = db.execute(
        select(Business).where(Business.slug == business_slug, Business.ics_token == token)
    ).scalar_one_or_none()
    if not business:
        raise HTTPException(status_code=404, detail="Calendar feed not found or invalid token")
    appts = db.execute(
        select(Appointment).where(Appointment.business_id == business.id)
    ).scalars().all()
    ics_text = generate_ics_feed(business, appts)
    return Response(
        content=ics_text,
        media_type="text/calendar; charset=utf-8",
        headers={"Content-Disposition": f'attachment; filename="{business.slug}.ics"'},
    )
