from datetime import datetime, time, timedelta, timezone
import secrets
from zoneinfo import ZoneInfo
from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from app.auth import hash_password
from app.models import (
    AgentConfig,
    Appointment,
    Business,
    BusinessHours,
    Call,
    Faq,
    NotificationOutbox,
    Service,
    Staff,
    ToolInvocation,
    TranscriptTurn,
    User,
)

TEMPLATES = {
    "clinic": {
        "name": "Aarav Dental & Skin Clinic",
        "vertical": "Dental & Skin Clinic",
        "address": "100 Feet Road, Indiranagar, Bengaluru 560038",
        "city": "Bengaluru",
        "region": "IN",
        "currency": "INR",
        "timezone": "Asia/Kolkata",
        "phone_e164": "+918045678900",
        "escalation_phone_e164": "+919845099887",
        "greeting_en": "Namaste! Thank you for calling Aarav Dental & Skin Clinic, Indiranagar. I'm Aria, your AI receptionist. This call may be recorded for quality and booking confirmation. How can I help you today?",
        "greeting_hi": "Namaste! Aarav Dental & Skin Clinic, Indiranagar mein call karne ke liye dhanyavaad. Main Aria hoon, aapki AI receptionist. Yeh call quality aur booking confirmation ke liye record ho sakti hai. Kaise madad karoon?",
        "services": [
            ("Dental Consultation", "Comprehensive oral checkup & digital scan", 30, 500),
            ("Dental Cleaning & Scaling", "Ultrasonic plaque removal & polishing", 45, 1200),
            ("Root Canal Assessment", "Pain evaluation, X-ray & treatment plan", 45, 900),
            ("Skin & Acne Consultation", "Dermatologist evaluation & care routine", 30, 800),
            ("Laser Skin Toning", "Brightening session with cooling care", 60, 3500),
        ],
        "staff": [
            ("Dr. Aarav Mehta", "Chief Dentist", "English, Hindi, Kannada"),
            ("Dr. Kavya Nair", "Dermatologist", "English, Hindi, Malayalam"),
        ],
        "faqs": [
            ("What are your clinic hours?", "We are open Monday to Saturday from 9:30 AM to 8:00 PM IST. Closed on Sundays.", "Hours", "timing open close hours sunday kab"),
            ("Do you accept UPI and cards?", "Yes, we accept UPI (PhonePe, GPay, Paytm), all credit/debit cards, and cash.", "Payments", "upi payment card cash gpay phonepe paytm"),
            ("Is parking available?", "Yes, free basement car and two-wheeler parking is available behind the building.", "Location", "parking address location kahan car bike"),
            ("Do you handle dental emergencies?", "Yes, for severe pain or swelling please let me know and I'll escalate immediately to our duty dentist.", "Emergency", "emergency pain swelling urgent dard"),
        ],
    },
    "salon": {
        "name": "Luxe Studio Salon & Spa",
        "vertical": "Salon, Hair & Spa",
        "address": "Linking Road, Bandra West, Mumbai 400050",
        "city": "Mumbai",
        "region": "IN",
        "currency": "INR",
        "timezone": "Asia/Kolkata",
        "phone_e164": "+912245671234",
        "escalation_phone_e164": "+919820011223",
        "greeting_en": "Welcome to Luxe Studio Salon & Spa, Bandra! I'm Aria, your AI receptionist. This call may be recorded for booking accuracy. Looking to book a haircut, spa session, or check prices?",
        "greeting_hi": "Luxe Studio Salon & Spa, Bandra mein swagat hai! Main Aria hoon. Haircut, facial ya spa slot book karna hai? Batayein kaise madad karoon!",
        "services": [
            ("Precision Haircut & Blowdry", "Wash, consultation, cut & styling", 45, 950),
            ("Hydra Glow Facial", "Deep cleansing & hydration therapy", 60, 2400),
            ("Keratin Hair Spa", "Repair & frizz-control treatment", 90, 4200),
            ("Classic Manicure & Pedicure", "Nail care, scrub & massage", 60, 1400),
        ],
        "staff": [
            ("Riya Kapoor", "Creative Hair Director", "English, Hindi, Marathi"),
            ("Sana Sheikh", "Lead Aesthetician", "English, Hindi"),
        ],
        "faqs": [
            ("Do you accept walk-ins?", "Walk-ins are welcome based on stylist availability, though pre-booking avoids wait times on weekends.", "Booking", "walkin walk-in booking appointment weekend"),
            ("What payment methods do you accept?", "UPI, cards, cash, and Luxe gift vouchers are all accepted.", "Payments", "upi payment card cash"),
        ],
    },
    "auto_service": {
        "name": "RapidCare Auto & Home Services",
        "vertical": "Auto Repair & Home Services",
        "address": "2450 Congress Ave, Austin, TX 78704",
        "city": "Austin",
        "region": "US",
        "currency": "USD",
        "timezone": "America/Chicago",
        "phone_e164": "+15125550199",
        "escalation_phone_e164": "+15125550144",
        "greeting_en": "Thanks for calling RapidCare Auto & Home Services in Austin! I'm Aria, your AI service desk assistant. This call may be recorded for scheduling quality. How can I help you today?",
        "greeting_hi": "RapidCare Auto & Home Services mein call karne ke liye shukriya! Main Aria hoon, kaise madad karoon?",
        "services": [
            ("Full Synthetic Oil Change", "Filter swap, fluid top-off & 21-point inspection", 45, 79),
            ("Brake & Tire Inspection", "Pad thickness check, rotation & safety report", 60, 49),
            ("AC Diagnostics & Recharge", "Cooling check, leak test & refrigerant service", 60, 129),
            ("Home HVAC Tune-Up", "Seasonal inspection & airflow calibration", 60, 99),
        ],
        "staff": [
            ("Marcus Reed", "Lead Service Technician", "English, Spanish"),
            ("Elena Gomez", "HVAC Specialist", "English, Spanish"),
        ],
        "faqs": [
            ("Do you offer same-day service?", "Yes, we reserve morning and early afternoon bays for same-day oil changes and urgent AC diagnostics.", "Booking", "same-day today urgent hours open"),
            ("What are your hours?", "Open Monday through Saturday, 8:00 AM to 6:30 PM Central Time.", "Hours", "hours timing open close"),
            ("Do you provide loaner rides?", "Yes, complimentary rideshare drop-off within 5 miles for services over $100.", "Location", "parking ride shuttle address"),
        ],
    },
}


def apply_business_template(db: Session, business: Business, template_key: str) -> None:
    tpl = TEMPLATES.get(template_key, TEMPLATES["clinic"])
    business.name = tpl["name"]
    business.vertical = tpl["vertical"]
    business.address = tpl["address"]
    business.city = tpl["city"]
    business.region = tpl["region"]
    business.currency = tpl["currency"]
    business.timezone = tpl["timezone"]
    business.phone_e164 = tpl["phone_e164"]
    business.escalation_phone_e164 = tpl["escalation_phone_e164"]

    db.execute(delete(Service).where(Service.business_id == business.id))
    db.execute(delete(Staff).where(Staff.business_id == business.id))
    db.execute(delete(Faq).where(Faq.business_id == business.id))

    for name, desc, dur, price in tpl["services"]:
        db.add(
            Service(
                business_id=business.id,
                name=name,
                description=desc,
                duration_mins=dur,
                price_amount=price,
                currency=tpl["currency"],
                active=True,
            )
        )
    for name, role, langs in tpl["staff"]:
        db.add(Staff(business_id=business.id, name=name, role=role, languages=langs, active=True))
    for q, a, cat, kw in tpl["faqs"]:
        db.add(Faq(business_id=business.id, question=q, answer=a, category=cat, keywords=kw))

    if business.agent_config:
        business.agent_config.greeting_en = tpl["greeting_en"]
        business.agent_config.greeting_hi = tpl["greeting_hi"]
        business.agent_config.default_language = "en-US" if tpl["region"] == "US" else "en-IN"
    db.commit()
    db.refresh(business)


def seed_database(db: Session) -> None:
    existing = db.execute(select(Business).where(Business.slug == "aarav-dental")).scalar_one_or_none()
    if existing:
        return

    tpl = TEMPLATES["clinic"]
    business = Business(
        slug="aarav-dental",
        name=tpl["name"],
        vertical=tpl["vertical"],
        address=tpl["address"],
        city=tpl["city"],
        region=tpl["region"],
        currency=tpl["currency"],
        timezone=tpl["timezone"],
        phone_e164=tpl["phone_e164"],
        escalation_phone_e164=tpl["escalation_phone_e164"],
        ai_enabled=True,
        after_hours_only=False,
        ics_token=secrets.token_hex(12),
    )
    db.add(business)
    db.flush()

    owner = User(
        business_id=business.id,
        name="Dr. Aarav Mehta",
        email="owner@voiceaura.app",
        phone_e164="+919845099887",
        password_hash=hash_password("voiceaura-demo"),
        role="owner",
    )
    db.add(owner)

    # Mon–Sat open 09:30–20:00, Sun closed
    for dow in range(7):
        db.add(
            BusinessHours(
                business_id=business.id,
                day_of_week=dow,
                open_time="09:30",
                close_time="20:00",
                is_closed=(dow == 6),
            )
        )

    services: list[Service] = []
    for name, desc, dur, price in tpl["services"]:
        svc = Service(
            business_id=business.id,
            name=name,
            description=desc,
            duration_mins=dur,
            price_amount=price,
            currency="INR",
            active=True,
        )
        db.add(svc)
        services.append(svc)
    db.flush()

    staff_list: list[Staff] = []
    for name, role, langs in tpl["staff"]:
        st = Staff(business_id=business.id, name=name, role=role, languages=langs, active=True)
        db.add(st)
        staff_list.append(st)
    db.flush()

    for q, a, cat, kw in tpl["faqs"]:
        db.add(Faq(business_id=business.id, question=q, answer=a, category=cat, keywords=kw))

    cfg = AgentConfig(
        business_id=business.id,
        assistant_name="Aria",
        default_language="en-IN",
        supported_languages="en-IN,hi-IN,hinglish,en-US",
        greeting_en=tpl["greeting_en"],
        greeting_hi=tpl["greeting_hi"],
        recording_disclosure_enabled=True,
        voice_id="anushka",
        llm_provider="auto",
        stt_provider="simulator",
        tts_provider="simulator",
        max_call_seconds=420,
    )
    db.add(cfg)

    tz = ZoneInfo("Asia/Kolkata")
    now_local = datetime.now(tz)
    tomorrow = now_local.date() + timedelta(days=1)
    if tomorrow.weekday() == 6:
        tomorrow += timedelta(days=1)

    sample_calls = [
        {
            "caller_name": "Rohan Sharma",
            "phone": "+919845011223",
            "lang": "hinglish",
            "outcome": "booked",
            "source": "plivo",
            "duration": 94,
            "latency": 640,
            "sentiment": "positive",
            "minutes_ago": 42,
            "summary": "Hinglish caller booked Dental Cleaning & Scaling for tomorrow 5:00 PM IST. Confirmed VA-1041 and queued WhatsApp message.",
            "turns": [
                ("agent", tpl["greeting_hi"], "hinglish", 180),
                ("caller", "Hi, kal shaam 5 baje dental cleaning ka slot mil sakta hai kya?", "hinglish", None),
                ("agent", "Haan! Kal 5:00 PM IST available hai Dental Cleaning (₹1,200) ke liye. Confirm karne ke liye apna naam aur number bata dijiye.", "hinglish", 680),
                ("caller", "Rohan Sharma, 9845011223", "hinglish", None),
                ("agent", "Done! Aapka booking VA-1041 confirm ho gaya hai kal shaam 5:00 PM IST ke liye. WhatsApp confirmation bhej diya gaya hai.", "hinglish", 610),
            ],
            "tools": [
                ("check_availability", '{"date":"tomorrow","service_query":"Dental Cleaning"}', '{"available_slots":["16:30","17:00","17:30"]}', 18),
                ("book_appointment", '{"customer_name":"Rohan Sharma","service_query":"Dental Cleaning"}', '{"booked":true,"booking_code":"VA-1041"}', 24),
            ],
        },
        {
            "caller_name": "Ananya Iyer",
            "phone": "+919900123456",
            "lang": "en-IN",
            "outcome": "inquiry",
            "source": "web_demo",
            "duration": 52,
            "latency": 590,
            "sentiment": "positive",
            "minutes_ago": 115,
            "summary": "Asked about UPI payments, parking, and dermatologist consultation fees (₹800).",
            "turns": [
                ("agent", tpl["greeting_en"], "en-IN", 160),
                ("caller", "Hi, what is the fee for a skin consultation and do you take UPI?", "en-IN", None),
                ("agent", "A Skin & Acne Consultation with Dr. Kavya Nair is ₹800 for 30 minutes, and yes — we accept UPI, cards, and cash.", "en-IN", 590),
            ],
            "tools": [
                ("list_services", "{}", '{"count":5}', 12),
                ("search_business_info", '{"query":"UPI payment"}', '{"matched":true}', 9),
            ],
        },
        {
            "caller_name": "Vikram Rao",
            "phone": "+919740998877",
            "lang": "en-IN",
            "outcome": "escalated",
            "source": "plivo",
            "duration": 38,
            "latency": 520,
            "sentiment": "urgent",
            "minutes_ago": 180,
            "summary": "Reported sudden severe molar pain and swelling. Escalated immediately to duty dentist (+91 98450 99887).",
            "turns": [
                ("agent", tpl["greeting_en"], "en-IN", 150),
                ("caller", "I have severe tooth pain and swelling since morning, is this an emergency?", "en-IN", None),
                ("agent", "I understand this is urgent. I've alerted our duty dentist at +91 98450 99887 for an immediate callback.", "en-IN", 520),
            ],
            "tools": [
                ("transfer_to_human", '{"reason":"Severe tooth pain & swelling","urgency":"emergency"}', '{"escalated":true}', 14),
            ],
        },
    ]

    created_calls: list[Call] = []
    for item in sample_calls:
        started = datetime.now(timezone.utc) - timedelta(minutes=item["minutes_ago"])
        c = Call(
            business_id=business.id,
            source=item["source"],
            caller_phone_e164=item["phone"],
            caller_name=item["caller_name"],
            language_detected=item["lang"],
            status="completed",
            outcome=item["outcome"],
            started_at=started,
            ended_at=started + timedelta(seconds=item["duration"]),
            duration_seconds=item["duration"],
            avg_latency_ms=item["latency"],
            summary=item["summary"],
            sentiment=item["sentiment"],
            consent_announced=True,
            followed_up=(item["outcome"] != "escalated"),
        )
        db.add(c)
        db.flush()
        created_calls.append(c)
        for seq, (spk, txt, lang, lat) in enumerate(item["turns"], start=1):
            db.add(
                TranscriptTurn(
                    call_id=c.id,
                    seq=seq,
                    speaker=spk,
                    text=txt,
                    language=lang,
                    latency_ms=lat,
                    created_at=started + timedelta(seconds=seq * 10),
                )
            )
        for tname, targs, tres, tdur in item["tools"]:
            db.add(
                ToolInvocation(
                    call_id=c.id,
                    tool_name=tname,
                    args_json=targs,
                    result_json=tres,
                    duration_ms=tdur,
                    success=True,
                )
            )

    # Seed upcoming appointments in IST
    slot_a = datetime.combine(tomorrow, time(17, 0), tzinfo=tz).astimezone(timezone.utc)
    slot_b = datetime.combine(tomorrow, time(11, 30), tzinfo=tz).astimezone(timezone.utc)
    slot_c = datetime.combine(tomorrow + timedelta(days=1 if tomorrow.weekday() != 5 else 2), time(16, 0), tzinfo=tz).astimezone(timezone.utc)

    appts = [
        Appointment(
            business_id=business.id,
            call_id=created_calls[0].id,
            booking_code="VA-1041",
            service_id=services[1].id,
            staff_id=staff_list[0].id,
            customer_name="Rohan Sharma",
            customer_phone_e164="+919845011223",
            start_time=slot_a,
            end_time=slot_a + timedelta(minutes=services[1].duration_mins),
            status="confirmed",
            price_amount=services[1].price_amount,
            currency="INR",
            language="hinglish",
            notes="Booked in Hinglish via Plivo inbound call",
        ),
        Appointment(
            business_id=business.id,
            call_id=None,
            booking_code="VA-1042",
            service_id=services[3].id,
            staff_id=staff_list[1].id,
            customer_name="Meera Krishnan",
            customer_phone_e164="+919886055441",
            start_time=slot_b,
            end_time=slot_b + timedelta(minutes=services[3].duration_mins),
            status="confirmed",
            price_amount=services[3].price_amount,
            currency="INR",
            language="en-IN",
            notes="Follow-up skincare check",
        ),
        Appointment(
            business_id=business.id,
            call_id=None,
            booking_code="VA-1043",
            service_id=services[4].id,
            staff_id=staff_list[1].id,
            customer_name="Siddharth Verma",
            customer_phone_e164="+919611223344",
            start_time=slot_c,
            end_time=slot_c + timedelta(minutes=services[4].duration_mins),
            status="confirmed",
            price_amount=services[4].price_amount,
            currency="INR",
            language="en-IN",
            notes="First laser skin toning session",
        ),
    ]
    for a in appts:
        db.add(a)
    db.flush()

    db.add(
        NotificationOutbox(
            business_id=business.id,
            appointment_id=appts[0].id,
            channel="whatsapp",
            recipient_phone=appts[0].customer_phone_e164,
            template="booking_confirmed",
            body=f"Confirmed! Rohan Sharma, your Dental Cleaning & Scaling at {business.name} is booked. Ref: VA-1041.",
            status="logged_mock",
        )
    )
    db.commit()
