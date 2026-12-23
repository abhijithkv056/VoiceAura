from zoneinfo import ZoneInfo
from sqlalchemy.orm import Session

from app.config import get_settings
from app.models import Appointment, Business, NotificationOutbox


def queue_booking_notification(
    db: Session,
    business: Business,
    appointment: Appointment,
    template: str = "booking_confirmed",
) -> NotificationOutbox:
    settings = get_settings()
    tz = ZoneInfo(business.timezone or "Asia/Kolkata")
    local_dt = appointment.start_time.astimezone(tz)
    date_label = local_dt.strftime("%a, %d %b %Y at %I:%M %p")
    service_name = appointment.service.name if appointment.service else "Appointment"

    if template == "booking_cancelled":
        body = (
            f"Hi {appointment.customer_name}, your booking {appointment.booking_code} "
            f"for {service_name} at {business.name} has been cancelled. Call us anytime to rebook!"
        )
    elif template == "booking_rescheduled":
        body = (
            f"Hi {appointment.customer_name}, your booking {appointment.booking_code} "
            f"at {business.name} is rescheduled to {date_label}. See you then!"
        )
    else:
        body = (
            f"Confirmed! {appointment.customer_name}, your {service_name} at {business.name} "
            f"is booked for {date_label}. Ref: {appointment.booking_code}. "
            f"Address: {business.address}."
        )

    channel = "whatsapp" if business.region == "IN" else "sms"
    status = "logged_mock" if settings.notification_provider == "mock" else "queued"
    item = NotificationOutbox(
        business_id=business.id,
        appointment_id=appointment.id,
        channel=channel,
        recipient_phone=appointment.customer_phone_e164,
        template=template,
        body=body,
        status=status,
    )
    db.add(item)
    db.flush()
    return item
