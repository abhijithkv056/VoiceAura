from __future__ import annotations

from dataclasses import dataclass, field
from datetime import date, datetime, timedelta
import re
from zoneinfo import ZoneInfo

from app.models import Business
from app.services.tools import ToolExecutor


HINDI_HINT_WORDS = {
    "kal", "aaj", "parso", "baje", "shaam", "subah", "dopahar", "chahiye",
    "karna", "hai", "haan", "nahi", "kitna", "kitne", "kahan", "kab", "mera",
    "meri", "naam", "namaste", "kripya", "bhai", "dijiye", "kar", "do",
    "appointment", "slot", "booking", "timing", "rupaye", "fees",
}

DEVANAGARI_RE = re.compile(r"[\u0900-\u097F]")
PHONE_RE = re.compile(r"(?:\+?91[\s-]?)?[6-9]\d{9}|(?:\+?1[\s-]?)?\(?\d{3}\)?[\s-]?\d{3}[\s-]?\d{4}")
BOOKING_CODE_RE = re.compile(r"\bVA-\d{4,5}\b", re.IGNORECASE)
TIME_RE = re.compile(r"\b(\d{1,2})(?::(\d{2}))?\s*(am|pm|baje)?\b", re.IGNORECASE)


def detect_language(text: str) -> str:
    if DEVANAGARI_RE.search(text):
        return "hi-IN"
    tokens = {w.strip(".,?!").lower() for w in text.split()}
    hindi_hits = len(tokens & {
        "kal", "aaj", "parso", "baje", "shaam", "subah", "dopahar", "chahiye",
        "karna", "hai", "haan", "nahi", "kitna", "kitne", "kahan", "kab", "mera",
        "meri", "naam", "namaste", "kripya", "dijiye", "rupaye",
    })
    if hindi_hits >= 1:
        return "hinglish"
    return "en-IN"


def _fmt_price(amount: float, currency: str) -> str:
    if currency == "USD":
        return f"${int(amount)}" if float(amount).is_integer() else f"${amount:.2f}"
    return f"₹{int(amount):,}"


@dataclass
class SimulatorState:
    pending_intent: str | None = None  # booking | reschedule | cancel
    service_query: str | None = None
    target_date: str | None = None
    available_slots: list[dict] = field(default_factory=list)
    selected_slot_iso: str | None = None
    selected_slot_label: str | None = None
    customer_name: str | None = None
    customer_phone: str | None = None
    booking_code: str | None = None


class SimulatorBrain:
    """Zero-key multilingual (EN / HI / Hinglish) AI receptionist with real DB tool calling."""

    def __init__(self, business: Business, tool_executor: ToolExecutor) -> None:
        self.business = business
        self.tools = tool_executor
        self.state = SimulatorState()

    def _parse_date(self, text: str) -> str:
        tz = ZoneInfo(self.business.timezone or "Asia/Kolkata")
        today = datetime.now(tz).date()
        low = text.lower()
        if "parso" in low or "day after" in low:
            return (today + timedelta(days=2)).isoformat()
        if "kal" in low or "tomorrow" in low:
            return (today + timedelta(days=1)).isoformat()
        if "aaj" in low or "today" in low:
            return today.isoformat()
        # YYYY-MM-DD explicit
        iso_match = re.search(r"\b(20\d{2}-\d{2}-\d{2})\b", low)
        if iso_match:
            return iso_match.group(1)
        return (today + timedelta(days=1)).isoformat()

    def _pick_slot_from_text(self, text: str, slots: list[dict]) -> dict | None:
        if not slots:
            return None
        low = text.lower()
        # Explicit hour match
        for m in TIME_RE.finditer(low):
            hr = int(m.group(1))
            mins = int(m.group(2) or 0)
            mer = (m.group(3) or "").lower()
            if hr > 23 or mins > 59:
                continue
            if mer == "pm" and hr < 12:
                hr += 12
            elif mer == "am" and hr == 12:
                hr = 0
            elif mer in ("baje", "") and 1 <= hr <= 7 and ("shaam" in low or "evening" in low or hr <= 7):
                if hr < 8:
                    hr += 12
            target_hhmm = f"{hr:02d}:{mins:02d}"
            for slot in slots:
                try:
                    sdt = datetime.fromisoformat(slot["start_time"])
                    if sdt.strftime("%H:%M") == target_hhmm:
                        return slot
                except Exception:
                    continue
        if "first" in low or "earliest" in low or "pehla" in low:
            return slots[0]
        if "evening" in low or "shaam" in low:
            for s in slots:
                if datetime.fromisoformat(s["start_time"]).hour >= 16:
                    return s
        if "morning" in low or "subah" in low:
            for s in slots:
                if datetime.fromisoformat(s["start_time"]).hour < 12:
                    return s
        return None

    def _extract_name(self, text: str) -> str | None:
        # "my name is Rohan Sharma" / "naam Rohan hai" / "I am Priya"
        patterns = [
            r"(?:my name is|i am|i'm|this is|naam)\s+([A-Za-z][A-Za-z\s]{1,30}?)(?:,|\.|hai|and|phone|number|\+?\d|$)",
        ]
        for pat in patterns:
            m = re.search(pat, text, re.IGNORECASE)
            if m:
                candidate = m.group(1).strip()
                if candidate.lower() not in {"calling", "looking", "trying", "asking", "free"}:
                    return candidate.title()
        # Short reply containing just a name (1–3 words, no digits, no booking verbs)
        cleaned = re.sub(r"[^A-Za-z\s]", "", text).strip()
        words = cleaned.split()
        stop = {
            "yes", "no", "ok", "okay", "sure", "haan", "nahi", "book", "slot",
            "cancel", "reschedule", "tomorrow", "today", "kal", "aaj", "thanks", "thank",
        }
        if 1 <= len(words) <= 3 and not any(w.lower() in stop for w in words) and not PHONE_RE.search(text):
            return cleaned.title()
        return None

    async def reply(self, user_text: str) -> dict:
        text = user_text.strip()
        low = text.lower()
        lang = detect_language(text)
        hinglish = lang in ("hinglish", "hi-IN")
        executed_tools: list[dict] = []
        outcome_hint: str | None = None
        booking_code_created: str | None = None

        # 1. Urgent / Emergency / Human escalation
        if any(k in low for k in [
            "emergency", "severe pain", "bleeding", "urgent", "manager",
            "talk to human", "real person", "human agent", "speak to someone",
            "doctor directly", "complaint", "angry", "bahut dard", "insaan se baat",
        ]):
            res = await self.tools.execute(
                "transfer_to_human",
                {"reason": text[:160], "urgency": "emergency" if any(x in low for x in ["emergency", "bleeding", "severe pain", "bahut dard"]) else "high"},
            )
            executed_tools.append(res)
            outcome_hint = "escalated"
            msg = (
                f"Main samajh sakti hoon, yeh urgent hai. Maine hamare desk ({self.business.escalation_phone_e164}) ko priority alert bhej diya hai — woh aapko 2 minute ke andar call back karenge."
                if hinglish
                else f"I understand this is urgent. I've sent a priority alert to our team at {self.business.escalation_phone_e164} — someone will connect with you within 2 minutes."
            )
            return {"text": msg, "language": lang, "tools": executed_tools, "outcome_hint": outcome_hint, "booking_code": None}

        # Extract phone & booking code opportunistically
        phone_match = PHONE_RE.search(text)
        if phone_match:
            self.state.customer_phone = phone_match.group(0)
        code_match = BOOKING_CODE_RE.search(text)
        if code_match:
            self.state.booking_code = code_match.group(0).upper()

        # 2. Cancel intent
        if "cancel" in low or self.state.pending_intent == "cancel":
            self.state.pending_intent = "cancel"
            key = self.state.booking_code or self.state.customer_phone
            if not key:
                msg = (
                    "Bilkul, main aapki booking cancel kar sakti hoon. Kripya apna booking code (jaise VA-1041) ya phone number bata dijiye."
                    if hinglish
                    else "I can cancel that for you. Please share your booking code (for example, VA-1041) or the phone number used for booking."
                )
                return {"text": msg, "language": lang, "tools": executed_tools, "outcome_hint": "inquiry", "booking_code": None}
            res = await self.tools.execute("cancel_appointment", {"booking_code_or_phone": key, "reason": "Caller requested cancellation"})
            executed_tools.append(res)
            self.state = SimulatorState()
            if res["success"] and res["result"].get("cancelled"):
                outcome_hint = "cancelled"
                code = res["result"]["booking_code"]
                msg = (
                    f"Aapki booking {code} cancel kar di gayi hai aur confirmation message queue ho gaya hai. Koi aur madad chahiye?"
                    if hinglish
                    else f"Your booking {code} has been cancelled and a confirmation notice has been queued. Can I help you with anything else?"
                )
            else:
                msg = res["result"].get("error", "I couldn't locate an active booking with that reference.")
            return {"text": msg, "language": lang, "tools": executed_tools, "outcome_hint": outcome_hint, "booking_code": None}

        # 3. Reschedule intent
        if "reschedule" in low or "shift" in low or "change time" in low or "postpone" in low or self.state.pending_intent == "reschedule":
            self.state.pending_intent = "reschedule"
            key = self.state.booking_code or self.state.customer_phone
            target_date = self._parse_date(text)
            if not self.state.available_slots:
                avail = await self.tools.execute("check_availability", {"date": target_date})
                executed_tools.append(avail)
                self.state.available_slots = avail["result"].get("available_slots", [])
                self.state.target_date = target_date
            if not key:
                sample = ", ".join(s["label"] for s in self.state.available_slots[:3])
                msg = (
                    f"Zaroor! Reschedule karne ke liye kripya apna booking code (jaise VA-1041) aur preferred time bata dijiye. Kal ke open slots: {sample}."
                    if hinglish
                    else f"Happy to reschedule that. Please share your booking code (e.g., VA-1041) and preferred time. Open slots on {target_date}: {sample}."
                )
                return {"text": msg, "language": lang, "tools": executed_tools, "outcome_hint": "inquiry", "booking_code": None}
            slot = self._pick_slot_from_text(text, self.state.available_slots) or (self.state.available_slots[0] if self.state.available_slots else None)
            if not slot:
                return {"text": f"I don't see open slots on {target_date}. Would you like to try another day?", "language": lang, "tools": executed_tools, "outcome_hint": "inquiry", "booking_code": None}
            res = await self.tools.execute("reschedule_appointment", {"booking_code_or_phone": key, "new_slot_start_iso": slot["start_time"]})
            executed_tools.append(res)
            self.state = SimulatorState()
            if res["success"] and res["result"].get("rescheduled"):
                outcome_hint = "rescheduled"
                msg = (
                    f"Done! Aapki booking {res['result']['booking_code']} reschedule hokar {res['result']['new_time_local']} ho gayi hai. Updated confirmation message bhej diya hai."
                    if hinglish
                    else f"Done! Your booking {res['result']['booking_code']} has been moved to {res['result']['new_time_local']}. An updated confirmation has been queued."
                )
                return {"text": msg, "language": lang, "tools": executed_tools, "outcome_hint": outcome_hint, "booking_code": res["result"]["booking_code"]}
            return {"text": res["result"].get("error", "Could not reschedule that booking."), "language": lang, "tools": executed_tools, "outcome_hint": "inquiry", "booking_code": None}

        # 4. Pricing / Service list inquiry (when not mid-booking confirmation)
        asking_price = any(k in low for k in ["price", "cost", "fee", "fees", "charge", "kitne", "kitna", "rate", "services", "menu"])
        if asking_price and not (self.state.pending_intent == "booking" and self.state.selected_slot_iso):
            svc_res = await self.tools.execute("list_services", {})
            executed_tools.append(svc_res)
            services = svc_res["result"].get("services", [])
            # Check if specific service mentioned
            matched = [s for s in services if any(w in s["name"].lower() for w in low.split() if len(w) > 3)]
            target = matched[:2] if matched else services[:4]
            summary = ", ".join(f"{s['name']} ({_fmt_price(s['price'], self.business.currency)}, {s['duration_mins']}m)" for s in target)
            msg = (
                f"Hamare charges: {summary}. Kya main aapke liye koi slot book kar doon?"
                if hinglish
                else f"Here are our rates at {self.business.name}: {summary}. Would you like me to check available slots and book one?"
            )
            return {"text": msg, "language": lang, "tools": executed_tools, "outcome_hint": "inquiry", "booking_code": None}

        # 5. Hours / address / FAQ inquiry
        asking_info = any(k in low for k in ["address", "where", "location", "kahan", "timing", "open", "hours", "close", "parking", "upi", "payment", "card", "sunday", "insurance"])
        if asking_info and not any(k in low for k in ["book", "slot", "appointment"]):
            info = await self.tools.execute("search_business_info", {"query": text})
            executed_tools.append(info)
            faqs = info["result"].get("matched_faqs", [])
            if faqs:
                ans = faqs[0]["answer"]
                msg = f"{ans} Aur kuch jaanna chahte hain?" if hinglish else f"{ans} Would you like to book an appointment?"
            else:
                msg = (
                    f"{self.business.name} ka address hai: {self.business.address}, {self.business.city}. Hum aam taur par Mon–Sat open rehte hain ({info['result']['hours'][0]}). Kya slot book karein?"
                    if hinglish
                    else f"{self.business.name} is located at {self.business.address}, {self.business.city}. Typical hours: {info['result']['hours'][0]}. Would you like to schedule a visit?"
                )
            return {"text": msg, "language": lang, "tools": executed_tools, "outcome_hint": "inquiry", "booking_code": None}

        # 6. Multi-turn booking flow
        booking_trigger = any(k in low for k in ["book", "appointment", "slot", "reserve", "schedule", "visit", "cleaning", "checkup", "haircut", "facial", "oil", "service", "chahiye"])
        if booking_trigger or self.state.pending_intent == "booking":
            self.state.pending_intent = "booking"

            # Infer service query if not set or newly mentioned
            if not self.state.service_query or booking_trigger:
                services_res = await self.tools.execute("list_services", {})
                executed_tools.append(services_res)
                services = services_res["result"].get("services", [])
                for s in services:
                    words = [w for w in s["name"].lower().split() if len(w) > 3]
                    if any(w in low for w in words):
                        self.state.service_query = s["name"]
                        break
                if not self.state.service_query and services:
                    self.state.service_query = services[0]["name"]

            # Determine target date and check real availability
            has_date_hint = any(k in low for k in ["kal", "aaj", "parso", "today", "tomorrow", "day after"]) or bool(re.search(r"20\d{2}-\d{2}-\d{2}", low))
            if not self.state.target_date or has_date_hint:
                self.state.target_date = self._parse_date(text)
                avail_res = await self.tools.execute(
                    "check_availability",
                    {"date": self.state.target_date, "service_query": self.state.service_query},
                )
                executed_tools.append(avail_res)
                self.state.available_slots = avail_res["result"].get("available_slots", [])

            # Pick requested slot
            chosen = self._pick_slot_from_text(text, self.state.available_slots)
            if chosen:
                self.state.selected_slot_iso = chosen["start_time"]
                self.state.selected_slot_label = chosen["label"]

            # Extract name if present
            if not self.state.customer_name and (self.state.selected_slot_iso or phone_match or "naam" in low or "name" in low or "i am" in low):
                extracted = self._extract_name(text)
                if extracted:
                    self.state.customer_name = extracted

            # Missing slot?
            if not self.state.selected_slot_iso:
                if not self.state.available_slots:
                    return {
                        "text": f"Sorry, we're fully booked or closed on {self.state.target_date}. Would you like me to check the next open day?",
                        "language": lang,
                        "tools": executed_tools,
                        "outcome_hint": "inquiry",
                        "booking_code": None,
                    }
                labels = ", ".join(s["label"] for s in self.state.available_slots[:4])
                msg = (
                    f"{self.state.target_date} ko {self.state.service_query} ke liye open slots hain: {labels}. Kaunsa time sahi rahega?"
                    if hinglish
                    else f"For {self.state.service_query} on {self.state.target_date}, we have {labels} open. Which time works best for you?"
                )
                return {"text": msg, "language": lang, "tools": executed_tools, "outcome_hint": "inquiry", "booking_code": None}

            # Missing name or phone?
            if not self.state.customer_name or not self.state.customer_phone:
                missing_hi = "apna naam aur phone number" if (not self.state.customer_name and not self.state.customer_phone) else ("apna naam" if not self.state.customer_name else "apna phone number")
                missing_en = "your name and phone number" if (not self.state.customer_name and not self.state.customer_phone) else ("your name" if not self.state.customer_name else "your phone number")
                msg = (
                    f"Great! Maine {self.state.selected_slot_label} ({self.state.target_date}) slot check kar liya hai. Confirm karne ke liye {missing_hi} bata dijiye."
                    if hinglish
                    else f"Great! {self.state.selected_slot_label} on {self.state.target_date} is open for {self.state.service_query}. Could you share {missing_en} to confirm?"
                )
                return {"text": msg, "language": lang, "tools": executed_tools, "outcome_hint": "inquiry", "booking_code": None}

            # Execute real booking!
            book_res = await self.tools.execute(
                "book_appointment",
                {
                    "customer_name": self.state.customer_name,
                    "customer_phone": self.state.customer_phone,
                    "service_query": self.state.service_query,
                    "slot_start_iso": self.state.selected_slot_iso,
                    "language": lang,
                    "notes": "Booked via VoiceAura interactive demo",
                },
            )
            executed_tools.append(book_res)
            if book_res["success"] and book_res["result"].get("booked"):
                data = book_res["result"]
                booking_code_created = data["booking_code"]
                outcome_hint = "booked"
                self.state = SimulatorState()
                msg = (
                    f"Aapka appointment confirm ho gaya hai! Booking code: {data['booking_code']} — {data['service']} ({data['start_time_local']}). Confirmation message {data['customer_phone']} par queue kar diya gaya hai."
                    if hinglish
                    else f"You're all set! Confirmed {data['service']} for {data['customer_name']} on {data['start_time_local']}. Reference: {data['booking_code']}. A confirmation has been queued to {data['customer_phone']}."
                )
                return {"text": msg, "language": lang, "tools": executed_tools, "outcome_hint": outcome_hint, "booking_code": booking_code_created}
            else:
                self.state.selected_slot_iso = None
                return {
                    "text": book_res["result"].get("error", "Sorry, that slot isn't available anymore. Please pick another time."),
                    "language": lang,
                    "tools": executed_tools,
                    "outcome_hint": "inquiry",
                    "booking_code": None,
                }

        # 7. Friendly default welcome / guidance
        msg = (
            f"Namaste! Main {self.business.name} ki AI receptionist hoon. Aap appointment book kar sakte hain, reschedule/cancel kar sakte hain, ya fees & timings pooch sakte hain. Kaise madad karoon?"
            if hinglish
            else f"I'm happy to help with {self.business.name}! You can ask about services & pricing, opening hours, book a new appointment, reschedule or cancel a booking, or ask for a human team member."
        )
        return {"text": msg, "language": lang, "tools": executed_tools, "outcome_hint": "inquiry", "booking_code": None}
