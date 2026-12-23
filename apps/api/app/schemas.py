from datetime import datetime
from pydantic import BaseModel, ConfigDict


class BusinessOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    slug: str
    name: str
    vertical: str
    address: str
    city: str
    region: str
    currency: str
    timezone: str
    phone_e164: str
    escalation_phone_e164: str
    ai_enabled: bool
    after_hours_only: bool
    google_calendar_id: str | None = None
    ics_token: str
    ics_url: str | None = None


class BusinessPatch(BaseModel):
    name: str | None = None
    vertical: str | None = None
    address: str | None = None
    city: str | None = None
    region: str | None = None
    currency: str | None = None
    timezone: str | None = None
    phone_e164: str | None = None
    escalation_phone_e164: str | None = None
    ai_enabled: bool | None = None
    after_hours_only: bool | None = None


class BusinessHoursOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    day_of_week: int
    open_time: str
    close_time: str
    is_closed: bool


class BusinessHoursUpdate(BaseModel):
    day_of_week: int
    open_time: str
    close_time: str
    is_closed: bool


class ServiceCreate(BaseModel):
    name: str
    description: str = ""
    duration_mins: int = 30
    price_amount: float = 500
    active: bool = True


class ServiceOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    name: str
    description: str
    duration_mins: int
    price_amount: float
    currency: str
    active: bool


class StaffOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    name: str
    role: str
    languages: str
    active: bool


class FaqCreate(BaseModel):
    question: str
    answer: str
    category: str = "General"
    keywords: str = ""


class FaqOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    question: str
    answer: str
    category: str
    keywords: str


class AgentConfigOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    assistant_name: str
    default_language: str
    supported_languages: str
    greeting_en: str
    greeting_hi: str
    recording_disclosure_enabled: bool
    voice_id: str
    llm_provider: str
    stt_provider: str
    tts_provider: str
    max_call_seconds: int


class AgentConfigPatch(BaseModel):
    assistant_name: str | None = None
    default_language: str | None = None
    supported_languages: str | None = None
    greeting_en: str | None = None
    greeting_hi: str | None = None
    recording_disclosure_enabled: bool | None = None
    voice_id: str | None = None
    llm_provider: str | None = None
    max_call_seconds: int | None = None


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    business_id: int
    name: str
    email: str
    phone_e164: str
    role: str


class AuthResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut
    business: BusinessOut


class LoginRequest(BaseModel):
    email: str
    password: str


class OtpRequest(BaseModel):
    phone_e164: str


class OtpVerifyRequest(BaseModel):
    phone_e164: str
    otp: str


class TranscriptTurnOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    seq: int
    speaker: str
    text: str
    language: str
    latency_ms: int | None = None
    created_at: datetime


class ToolInvocationOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    tool_name: str
    args_json: str
    result_json: str
    duration_ms: int
    success: bool
    created_at: datetime


class CallOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    source: str
    caller_phone_e164: str
    caller_name: str | None = None
    language_detected: str
    status: str
    outcome: str
    started_at: datetime
    ended_at: datetime | None = None
    duration_seconds: int
    avg_latency_ms: int | None = None
    summary: str | None = None
    sentiment: str
    consent_announced: bool
    followed_up: bool
    transcripts: list[TranscriptTurnOut] | None = None
    tool_invocations: list[ToolInvocationOut] | None = None


class AppointmentOut(BaseModel):
    id: int
    call_id: int | None = None
    booking_code: str
    service_id: int
    service_name: str
    staff_id: int | None = None
    staff_name: str | None = None
    customer_name: str
    customer_phone_e164: str
    start_time: datetime
    end_time: datetime
    status: str
    price_amount: float
    currency: str
    language: str
    notes: str
    created_at: datetime


class BookingCreate(BaseModel):
    service_id: int
    staff_id: int | None = None
    customer_name: str
    customer_phone_e164: str
    start_time: str
    notes: str = ""
    language: str = "en-IN"


class BookingStatusPatch(BaseModel):
    status: str


class BookingReschedule(BaseModel):
    new_start_time: str


class BookingCancel(BaseModel):
    reason: str = ""


class NotificationOutboxOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    appointment_id: int | None = None
    channel: str
    recipient_phone: str
    template: str
    body: str
    status: str
    created_at: datetime


class ApplyTemplateRequest(BaseModel):
    template: str  # clinic | salon | auto_service
