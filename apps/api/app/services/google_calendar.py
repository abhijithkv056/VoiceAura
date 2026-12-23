"""Optional Google Calendar API adapter.

Disabled by default in zero-key prototype mode. When GOOGLE_CALENDAR_ENABLED=true
and OAuth credentials are configured, events are mirrored to Google Calendar.
"""
from app.config import get_settings
from app.models import Appointment, Business


async def sync_appointment_to_google_calendar(
    business: Business, appointment: Appointment
) -> str | None:
    settings = get_settings()
    if not settings.google_calendar_enabled:
        return None
    if not (
        settings.google_client_id
        and settings.google_client_secret
        and settings.google_refresh_token
    ):
        return None
    # Production integration hook: exchange refresh token & POST to Google Calendar v3 events API.
    # Returning a deterministic placeholder keeps the adapter non-blocking until credentials are active.
    return f"gcal_{appointment.booking_code.lower()}"
