from datetime import datetime, timezone
from sqlalchemy import (
    Boolean,
    DateTime,
    Float,
    ForeignKey,
    Integer,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db import Base


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class Business(Base):
    __tablename__ = "businesses"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    slug: Mapped[str] = mapped_column(String(80), unique=True, index=True)
    name: Mapped[str] = mapped_column(String(160))
    vertical: Mapped[str] = mapped_column(String(80))
    address: Mapped[str] = mapped_column(String(255))
    city: Mapped[str] = mapped_column(String(80))
    region: Mapped[str] = mapped_column(String(8), default="IN")  # IN | US
    currency: Mapped[str] = mapped_column(String(8), default="INR")  # INR | USD
    timezone: Mapped[str] = mapped_column(String(64), default="Asia/Kolkata")
    phone_e164: Mapped[str] = mapped_column(String(32))
    escalation_phone_e164: Mapped[str] = mapped_column(String(32))
    ai_enabled: Mapped[bool] = mapped_column(Boolean, default=True)
    after_hours_only: Mapped[bool] = mapped_column(Boolean, default=False)
    google_calendar_id: Mapped[str | None] = mapped_column(String(160), nullable=True)
    ics_token: Mapped[str] = mapped_column(String(64), index=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)

    users: Mapped[list["User"]] = relationship(back_populates="business", cascade="all, delete-orphan")
    hours: Mapped[list["BusinessHours"]] = relationship(back_populates="business", cascade="all, delete-orphan")
    services: Mapped[list["Service"]] = relationship(back_populates="business", cascade="all, delete-orphan")
    staff: Mapped[list["Staff"]] = relationship(back_populates="business", cascade="all, delete-orphan")
    faqs: Mapped[list["Faq"]] = relationship(back_populates="business", cascade="all, delete-orphan")
    agent_config: Mapped["AgentConfig"] = relationship(
        back_populates="business", uselist=False, cascade="all, delete-orphan"
    )


class User(Base):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    business_id: Mapped[int] = mapped_column(ForeignKey("businesses.id"), index=True)
    name: Mapped[str] = mapped_column(String(120))
    email: Mapped[str] = mapped_column(String(160), unique=True, index=True)
    phone_e164: Mapped[str] = mapped_column(String(32), index=True)
    password_hash: Mapped[str] = mapped_column(String(255))
    role: Mapped[str] = mapped_column(String(32), default="owner")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)

    business: Mapped["Business"] = relationship(back_populates="users")


class BusinessHours(Base):
    __tablename__ = "business_hours"
    __table_args__ = (UniqueConstraint("business_id", "day_of_week", name="uq_business_day"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    business_id: Mapped[int] = mapped_column(ForeignKey("businesses.id"), index=True)
    day_of_week: Mapped[int] = mapped_column(Integer)  # 0=Mon .. 6=Sun
    open_time: Mapped[str] = mapped_column(String(8), default="09:30")
    close_time: Mapped[str] = mapped_column(String(8), default="20:00")
    is_closed: Mapped[bool] = mapped_column(Boolean, default=False)

    business: Mapped["Business"] = relationship(back_populates="hours")


class Service(Base):
    __tablename__ = "services"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    business_id: Mapped[int] = mapped_column(ForeignKey("businesses.id"), index=True)
    name: Mapped[str] = mapped_column(String(120))
    description: Mapped[str] = mapped_column(Text, default="")
    duration_mins: Mapped[int] = mapped_column(Integer, default=30)
    price_amount: Mapped[float] = mapped_column(Float, default=500.0)
    currency: Mapped[str] = mapped_column(String(8), default="INR")
    active: Mapped[bool] = mapped_column(Boolean, default=True)

    business: Mapped["Business"] = relationship(back_populates="services")


class Staff(Base):
    __tablename__ = "staff"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    business_id: Mapped[int] = mapped_column(ForeignKey("businesses.id"), index=True)
    name: Mapped[str] = mapped_column(String(120))
    role: Mapped[str] = mapped_column(String(120))
    languages: Mapped[str] = mapped_column(String(160), default="English, Hindi")
    active: Mapped[bool] = mapped_column(Boolean, default=True)

    business: Mapped["Business"] = relationship(back_populates="staff")


class Faq(Base):
    __tablename__ = "faqs"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    business_id: Mapped[int] = mapped_column(ForeignKey("businesses.id"), index=True)
    question: Mapped[str] = mapped_column(String(255))
    answer: Mapped[str] = mapped_column(Text)
    category: Mapped[str] = mapped_column(String(64), default="General")
    keywords: Mapped[str] = mapped_column(String(255), default="")

    business: Mapped["Business"] = relationship(back_populates="faqs")


class AgentConfig(Base):
    __tablename__ = "agent_configs"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    business_id: Mapped[int] = mapped_column(ForeignKey("businesses.id"), unique=True, index=True)
    assistant_name: Mapped[str] = mapped_column(String(80), default="Aria")
    default_language: Mapped[str] = mapped_column(String(24), default="en-IN")
    supported_languages: Mapped[str] = mapped_column(
        String(160), default="en-IN,hi-IN,hinglish,en-US"
    )
    greeting_en: Mapped[str] = mapped_column(Text)
    greeting_hi: Mapped[str] = mapped_column(Text)
    recording_disclosure_enabled: Mapped[bool] = mapped_column(Boolean, default=True)
    voice_id: Mapped[str] = mapped_column(String(64), default="anushka")
    llm_provider: Mapped[str] = mapped_column(String(32), default="auto")
    stt_provider: Mapped[str] = mapped_column(String(32), default="simulator")
    tts_provider: Mapped[str] = mapped_column(String(32), default="simulator")
    max_call_seconds: Mapped[int] = mapped_column(Integer, default=420)

    business: Mapped["Business"] = relationship(back_populates="agent_config")


class Call(Base):
    __tablename__ = "calls"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    business_id: Mapped[int] = mapped_column(ForeignKey("businesses.id"), index=True)
    source: Mapped[str] = mapped_column(String(24), default="web_demo")
    caller_phone_e164: Mapped[str] = mapped_column(String(32), default="+919800000000")
    caller_name: Mapped[str | None] = mapped_column(String(120), nullable=True)
    language_detected: Mapped[str] = mapped_column(String(24), default="en-IN")
    status: Mapped[str] = mapped_column(String(24), default="active")
    outcome: Mapped[str] = mapped_column(String(24), default="inquiry")
    started_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    ended_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    duration_seconds: Mapped[int] = mapped_column(Integer, default=0)
    avg_latency_ms: Mapped[int | None] = mapped_column(Integer, nullable=True)
    summary: Mapped[str | None] = mapped_column(Text, nullable=True)
    sentiment: Mapped[str] = mapped_column(String(24), default="positive")
    external_call_id: Mapped[str | None] = mapped_column(String(120), nullable=True)
    recording_url: Mapped[str | None] = mapped_column(String(255), nullable=True)
    consent_announced: Mapped[bool] = mapped_column(Boolean, default=True)
    followed_up: Mapped[bool] = mapped_column(Boolean, default=False)

    transcripts: Mapped[list["TranscriptTurn"]] = relationship(
        back_populates="call", cascade="all, delete-orphan", order_by="TranscriptTurn.seq"
    )
    tool_invocations: Mapped[list["ToolInvocation"]] = relationship(
        back_populates="call", cascade="all, delete-orphan", order_by="ToolInvocation.id"
    )


class TranscriptTurn(Base):
    __tablename__ = "transcript_turns"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    call_id: Mapped[int] = mapped_column(ForeignKey("calls.id"), index=True)
    seq: Mapped[int] = mapped_column(Integer)
    speaker: Mapped[str] = mapped_column(String(16))  # caller | agent | system
    text: Mapped[str] = mapped_column(Text)
    language: Mapped[str] = mapped_column(String(24), default="en-IN")
    latency_ms: Mapped[int | None] = mapped_column(Integer, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)

    call: Mapped["Call"] = relationship(back_populates="transcripts")


class ToolInvocation(Base):
    __tablename__ = "tool_invocations"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    call_id: Mapped[int] = mapped_column(ForeignKey("calls.id"), index=True)
    tool_name: Mapped[str] = mapped_column(String(64))
    args_json: Mapped[str] = mapped_column(Text, default="{}")
    result_json: Mapped[str] = mapped_column(Text, default="{}")
    duration_ms: Mapped[int] = mapped_column(Integer, default=0)
    success: Mapped[bool] = mapped_column(Boolean, default=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)

    call: Mapped["Call"] = relationship(back_populates="tool_invocations")


class Appointment(Base):
    __tablename__ = "appointments"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    business_id: Mapped[int] = mapped_column(ForeignKey("businesses.id"), index=True)
    call_id: Mapped[int | None] = mapped_column(ForeignKey("calls.id"), nullable=True)
    booking_code: Mapped[str] = mapped_column(String(24), unique=True, index=True)
    service_id: Mapped[int] = mapped_column(ForeignKey("services.id"))
    staff_id: Mapped[int | None] = mapped_column(ForeignKey("staff.id"), nullable=True)
    customer_name: Mapped[str] = mapped_column(String(120))
    customer_phone_e164: Mapped[str] = mapped_column(String(32), index=True)
    start_time: Mapped[datetime] = mapped_column(DateTime(timezone=True), index=True)
    end_time: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    status: Mapped[str] = mapped_column(String(24), default="confirmed")
    price_amount: Mapped[float] = mapped_column(Float, default=0.0)
    currency: Mapped[str] = mapped_column(String(8), default="INR")
    language: Mapped[str] = mapped_column(String(24), default="en-IN")
    notes: Mapped[str] = mapped_column(Text, default="")
    external_event_id: Mapped[str | None] = mapped_column(String(160), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)

    service: Mapped["Service"] = relationship()
    staff: Mapped["Staff | None"] = relationship()


class NotificationOutbox(Base):
    __tablename__ = "notification_outbox"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    business_id: Mapped[int] = mapped_column(ForeignKey("businesses.id"), index=True)
    appointment_id: Mapped[int | None] = mapped_column(ForeignKey("appointments.id"), nullable=True)
    channel: Mapped[str] = mapped_column(String(16), default="whatsapp")
    recipient_phone: Mapped[str] = mapped_column(String(32))
    template: Mapped[str] = mapped_column(String(64))
    body: Mapped[str] = mapped_column(Text)
    status: Mapped[str] = mapped_column(String(24), default="logged_mock")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
