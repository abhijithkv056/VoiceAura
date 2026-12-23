from __future__ import annotations

from datetime import date, datetime, timedelta, timezone
import json
import time
from sqlalchemy import or_, select
from sqlalchemy.orm import Session

from app.models import Appointment, Business, BusinessHours, Faq, Service, Staff, ToolInvocation
from app.services.calendar_service import (
    generate_booking_code,
    get_available_slots,
    get_tz,
    has_slot_conflict,
    normalize_phone_e164,
    parse_local_slot,
)
from app.services.notifications import queue_booking_notification
from app.services.realtime import event_hub


DAY_NAMES = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]

# OpenAI / Gemini compatible JSON schema declarations
TOOL_DECLARATIONS = [
    {
        "type": "function",
        "function": {
            "name": "search_business_info",
            "description": "Search business FAQs, opening hours, address, parking, payment methods, and policies.",
            "parameters": {
                "type": "object",
                "properties": {"query": {"type": "string"}},
                "required": ["query"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "list_services",
            "description": "List all active services with durations and prices.",
            "parameters": {"type": "object", "properties": {}},
        },
    },
    {
        "type": "function",
        "function": {
            "name": "check_availability",
            "description": "Check open appointment slots for a given YYYY-MM-DD date and service name or ID.",
            "parameters": {
                "type": "object",
                "properties": {
                    "date": {"type": "string", "description": "ISO date YYYY-MM-DD in business timezone"},
                    "service_query": {"type": "string", "description": "Service name or numeric ID"},
                },
                "required": ["date"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "book_appointment",
            "description": "Create a confirmed appointment after checking availability and confirming customer name & phone.",
            "parameters": {
                "type": "object",
                "properties": {
                    "customer_name": {"type": "string"},
                    "customer_phone": {"type": "string"},
                    "service_query": {"type": "string"},
                    "slot_start_iso": {"type": "string", "description": "ISO timestamp for slot start"},
                    "language": {"type": "string"},
                    "notes": {"type": "string"},
                },
                "required": ["customer_name", "customer_phone", "service_query", "slot_start_iso"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "reschedule_appointment",
            "description": "Reschedule an existing appointment using booking code (e.g. VA-1041) or phone number.",
            "parameters": {
                "type": "object",
                "properties": {
                    "booking_code_or_phone": {"type": "string"},
                    "new_slot_start_iso": {"type": "string"},
                },
                "required": ["booking_code_or_phone", "new_slot_start_iso"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "cancel_appointment",
            "description": "Cancel an existing appointment by booking code or phone number.",
            "parameters": {
                "type": "object",
                "properties": {
                    "booking_code_or_phone": {"type": "string"},
                    "reason": {"type": "string"},
                },
                "required": ["booking_code_or_phone"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "transfer_to_human",
            "description": "Escalate urgent, medical emergency, or frustrated callers to a human staff member.",
            "parameters": {
                "type": "object",
                "properties": {
                    "reason": {"type": "string"},
                    "urgency": {"type": "string", "enum": ["normal", "high", "emergency"]},
                },
                "required": ["reason", "urgency"],
            },
        },
    },
]


def _serialize_appointment(appt: Appointment) -> dict:
    return {
        "id": appt.id,
        "call_id": appt.call_id,
        "booking_code": appt.booking_code,
        "service_id": appt.service_id,
        "service_name": appt.service.name if appt.service else "Service",
        "staff_id": appt.staff_id,
        "staff_name": appt.staff.name if appt.staff else None,
        "customer_name": appt.customer_name,
        "customer_phone_e164": appt.customer_phone_e164,
        "start_time": appt.start_time.isoformat(),
        "end_time": appt.end_time.isoformat(),
        "status": appt.status,
        "price_amount": appt.price_amount,
        "currency": appt.currency,
        "language": appt.language,
        "notes": appt.notes,
        "created_at": appt.created_at.isoformat(),
    }


class ToolExecutor:
    def __init__(self, db: Session, business: Business, call_id: int | None = None) -> None:
        self.db = db
        self.business = business
        self.call_id = call_id

    def _find_service(self, query: str | None) -> Service | None:
        services = self.db.execute(
            select(Service).where(
                Service.business_id == self.business.id, Service.active.is_(True)
            )
        ).scalars().all()
        if not services:
            return None
        if not query:
            return services[0]
        q = query.strip().lower()
        if q.isdigit():
            for s in services:
                if s.id == int(q):
                    return s
        for s in services:
            if q in s.name.lower() or s.name.lower() in q:
                return s
        # Word overlap fallback
        q_words = set(q.replace("-", " ").split())
        best = None
        best_score = 0
        for s in services:
            s_words = set((s.name + " " + s.description).lower().split())
            score = len(q_words & s_words)
            if score > best_score:
                best_score = score
                best = s
        return best or services[0]

    def _record(self, tool_name: str, args: dict, result: dict, started: float, success: bool) -> dict:
        duration_ms = max(1, int((time.perf_counter() - started) * 1000))
        inv_dict = None
        if self.call_id is not None:
            inv = ToolInvocation(
                call_id=self.call_id,
                tool_name=tool_name,
                args_json=json.dumps(args, default=str),
                result_json=json.dumps(result, default=str),
                duration_ms=duration_ms,
                success=success,
            )
            self.db.add(inv)
            self.db.commit()
            self.db.refresh(inv)
            inv_dict = {
                "id": inv.id,
                "tool_name": inv.tool_name,
                "args_json": inv.args_json,
                "result_json": inv.result_json,
                "duration_ms": inv.duration_ms,
                "success": inv.success,
                "created_at": inv.created_at.isoformat(),
            }
        return {"tool_name": tool_name, "args": args, "result": result, "duration_ms": duration_ms, "success": success, "record": inv_dict}

    async def execute(self, tool_name: str, args: dict) -> dict:
        started = time.perf_counter()
        try:
            if tool_name == "search_business_info":
                res = self._search_business_info(args.get("query", ""))
            elif tool_name == "list_services":
                res = self._list_services()
            elif tool_name == "check_availability":
                res = self._check_availability(args.get("date", ""), args.get("service_query"))
            elif tool_name == "book_appointment":
                res = await self._book_appointment(args)
            elif tool_name == "reschedule_appointment":
                res = await self._reschedule_appointment(args)
            elif tool_name == "cancel_appointment":
                res = await self._cancel_appointment(args)
            elif tool_name == "transfer_to_human":
                res = await self._transfer_to_human(args)
            else:
                return self._record(tool_name, args, {"error": f"Unknown tool: {tool_name}"}, started, False)

            ok = "error" not in res
            entry = self._record(tool_name, args, res, started, ok)
            if self.call_id is not None and entry["record"]:
                await event_hub.broadcast(
                    self.business.id,
                    "call.tool_called",
                    {"call_id": self.call_id, "tool": entry["record"]},
                )
            return entry
        except Exception as exc:
            self.db.rollback()
            return self._record(tool_name, args, {"error": str(exc)}, started, False)

    def _search_business_info(self, query: str) -> dict:
        q = (query or "").lower()
        faqs = self.db.execute(
            select(Faq).where(Faq.business_id == self.business.id)
        ).scalars().all()
        hours = self.db.execute(
            select(BusinessHours)
            .where(BusinessHours.business_id == self.business.id)
            .order_by(BusinessHours.day_of_week)
        ).scalars().all()

        matches = []
        q_tokens = {w for w in q.replace("?", "").split() if len(w) > 2}
        for f in faqs:
            haystack = f"{f.question} {f.answer} {f.category} {f.keywords}".lower()
            score = sum(1 for tok in q_tokens if tok in haystack)
            if score > 0 or (q and q in haystack):
                matches.append((score, {"question": f.question, "answer": f.answer, "category": f.category}))
        matches.sort(key=lambda x: x[0], reverse=True)

        hours_text = [
            f"{DAY_NAMES[h.day_of_week]}: {'Closed' if h.is_closed else f'{h.open_time}-{h.close_time}'}"
            for h in hours
        ]
        return {
            "business_name": self.business.name,
            "address": self.business.address,
            "city": self.business.city,
            "phone": self.business.phone_e164,
            "hours": hours_text,
            "matched_faqs": [m[1] for m in matches[:3]],
        }

    def _list_services(self) -> dict:
        services = self.db.execute(
            select(Service).where(
                Service.business_id == self.business.id, Service.active.is_(True)
            )
        ).scalars().all()
        return {
            "currency": self.business.currency,
            "services": [
                {
                    "id": s.id,
                    "name": s.name,
                    "duration_mins": s.duration_mins,
                    "price": s.price_amount,
                    "description": s.description,
                }
                for s in services
            ],
        }

    def _check_availability(self, date_str: str, service_query: str | None) -> dict:
        tz = get_tz(self.business.timezone)
        try:
            target_date = date.fromisoformat(date_str) if date_str else datetime.now(tz).date() + timedelta(days=1)
        except ValueError:
            target_date = datetime.now(tz).date() + timedelta(days=1)

        service = self._find_service(service_query)
        if not service:
            return {"error": "No active services configured"}

        slots = get_available_slots(self.db, self.business, target_date, service)
        return {
            "date": target_date.isoformat(),
            "timezone": self.business.timezone,
            "service": service.name,
            "price": service.price_amount,
            "currency": self.business.currency,
            "duration_mins": service.duration_mins,
            "available_slots": slots[:24],
            "total_open_slots": len(slots),
        }

    async def _book_appointment(self, args: dict) -> dict:
        service = self._find_service(args.get("service_query"))
        if not service:
            return {"error": "Service not found"}

        slot_dt = parse_local_slot(args["slot_start_iso"], self.business.timezone)
        end_dt = slot_dt + timedelta(minutes=service.duration_mins)
        if has_slot_conflict(self.db, self.business.id, slot_dt, end_dt):
            return {"error": "That slot was just booked. Please pick another available time."}

        staff = self.db.execute(
            select(Staff).where(Staff.business_id == self.business.id, Staff.active.is_(True))
        ).scalars().first()

        phone = normalize_phone_e164(args.get("customer_phone", ""), self.business.region)
        code = generate_booking_code(self.db)
        appt = Appointment(
            business_id=self.business.id,
            call_id=self.call_id,
            booking_code=code,
            service_id=service.id,
            staff_id=staff.id if staff else None,
            customer_name=args["customer_name"].strip()[:120],
            customer_phone_e164=phone,
            start_time=slot_dt.astimezone(timezone.utc),
            end_time=end_dt.astimezone(timezone.utc),
            status="confirmed",
            price_amount=service.price_amount,
            currency=self.business.currency,
            language=args.get("language", "en-IN"),
            notes=args.get("notes", "Booked via AI voice receptionist"),
        )
        self.db.add(appt)
        self.db.flush()
        queue_booking_notification(self.db, self.business, appt, "booking_confirmed")
        self.db.commit()
        self.db.refresh(appt)

        payload = _serialize_appointment(appt)
        await event_hub.broadcast(self.business.id, "booking.created", payload)
        return {
            "booked": True,
            "booking_code": appt.booking_code,
            "service": service.name,
            "price": service.price_amount,
            "currency": self.business.currency,
            "start_time_local": slot_dt.strftime("%a, %d %b %Y at %I:%M %p"),
            "customer_name": appt.customer_name,
            "customer_phone": appt.customer_phone_e164,
            "appointment": payload,
        }

    async def _reschedule_appointment(self, args: dict) -> dict:
        key = (args.get("booking_code_or_phone") or "").strip()
        appt = self.db.execute(
            select(Appointment).where(
                Appointment.business_id == self.business.id,
                Appointment.status.in_(["confirmed", "rescheduled"]),
                or_(
                    Appointment.booking_code == key.upper(),
                    Appointment.customer_phone_e164.contains(key[-10:]) if len(key) >= 7 else False,
                ),
            ).order_by(Appointment.start_time.desc())
        ).scalars().first()
        if not appt:
            return {"error": f"No active booking found for '{key}'"}

        duration_mins = appt.service.duration_mins if appt.service else 30
        new_start = parse_local_slot(args["new_slot_start_iso"], self.business.timezone)
        new_end = new_start + timedelta(minutes=duration_mins)
        if has_slot_conflict(self.db, self.business.id, new_start, new_end, exclude_booking_id=appt.id):
            return {"error": "Requested new slot is already occupied."}

        appt.start_time = new_start.astimezone(timezone.utc)
        appt.end_time = new_end.astimezone(timezone.utc)
        appt.status = "rescheduled"
        queue_booking_notification(self.db, self.business, appt, "booking_rescheduled")
        self.db.commit()
        self.db.refresh(appt)

        payload = _serialize_appointment(appt)
        await event_hub.broadcast(self.business.id, "booking.updated", payload)
        return {
            "rescheduled": True,
            "booking_code": appt.booking_code,
            "new_time_local": new_start.strftime("%a, %d %b %Y at %I:%M %p"),
            "appointment": payload,
        }

    async def _cancel_appointment(self, args: dict) -> dict:
        key = (args.get("booking_code_or_phone") or "").strip()
        appt = self.db.execute(
            select(Appointment).where(
                Appointment.business_id == self.business.id,
                Appointment.status.in_(["confirmed", "rescheduled"]),
                or_(
                    Appointment.booking_code == key.upper(),
                    Appointment.customer_phone_e164.contains(key[-10:]) if len(key) >= 7 else False,
                ),
            ).order_by(Appointment.start_time.desc())
        ).scalars().first()
        if not appt:
            return {"error": f"No active booking found for '{key}'"}

        appt.status = "cancelled"
        if args.get("reason"):
            appt.notes = f"{appt.notes} | Cancelled: {args['reason']}".strip(" |")
        queue_booking_notification(self.db, self.business, appt, "booking_cancelled")
        self.db.commit()
        self.db.refresh(appt)

        payload = _serialize_appointment(appt)
        await event_hub.broadcast(self.business.id, "booking.updated", payload)
        return {"cancelled": True, "booking_code": appt.booking_code, "appointment": payload}

    async def _transfer_to_human(self, args: dict) -> dict:
        reason = args.get("reason", "Caller requested a human")
        urgency = args.get("urgency", "normal")
        await event_hub.broadcast(
            self.business.id,
            "escalation.requested",
            {
                "call_id": self.call_id or 0,
                "reason": reason,
                "urgency": urgency,
                "caller_phone": self.business.escalation_phone_e164,
            },
        )
        return {
            "escalated": True,
            "urgency": urgency,
            "reason": reason,
            "handoff_number": self.business.escalation_phone_e164,
            "eta": "Immediate ring / callback within 2 minutes",
        }
