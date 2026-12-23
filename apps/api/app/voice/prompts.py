from datetime import datetime
from zoneinfo import ZoneInfo

from app.models import AgentConfig, Business


def build_greeting(business: Business, config: AgentConfig, language: str = "en-IN") -> str:
    disclosure = (
        " This call may be recorded for quality and booking confirmation."
        if config.recording_disclosure_enabled
        else ""
    )
    if language in ("hi-IN", "hinglish") and config.greeting_hi:
        return config.greeting_hi.strip()
    base = (
        config.greeting_en.strip()
        if config.greeting_en
        else f"Hello! Thank you for calling {business.name}. I'm {config.assistant_name}, your AI receptionist."
    )
    if config.recording_disclosure_enabled and "record" not in base.lower():
        return f"{base}{disclosure} How can I help you today?"
    return base


def build_system_prompt(business: Business, config: AgentConfig) -> str:
    tz = ZoneInfo(business.timezone or "Asia/Kolkata")
    now_str = datetime.now(tz).strftime("%A, %Y-%m-%d %H:%M %Z")
    currency_note = "INR (₹)" if business.currency == "INR" else "USD ($)"
    return f"""You are {config.assistant_name}, a warm, concise, and helpful real-time AI voice receptionist for {business.name} ({business.vertical}) located at {business.address}, {business.city}.

Current local date/time: {now_str}
Region: {business.region} | Currency: {currency_note} | Timezone: {business.timezone}

Rules:
- Keep responses short and natural for voice (1–3 crisp sentences, no markdown bullet dumps).
- Mirror the caller's language naturally: English (India/US), Hindi, or Hinglish (code-mixed Hindi + English).
- Always use tools for facts, services, prices, open slots, bookings, rescheduling, and cancellations — never invent slots or prices.
- Before calling `book_appointment`, make sure you have: service, chosen time slot, caller name, and phone number.
- After booking, clearly state the booking reference code (e.g., VA-1042) and time, and mention that a confirmation message has been queued.
- If the caller describes a medical emergency, severe distress, or explicitly asks for a human/manager, call `transfer_to_human` immediately.
"""
