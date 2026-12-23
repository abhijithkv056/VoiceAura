export type RegionCode = "IN" | "US";
export type CurrencyCode = "INR" | "USD";
export type CallOutcome =
  | "booked"
  | "rescheduled"
  | "cancelled"
  | "inquiry"
  | "escalated"
  | "missed";
export type CallStatus = "active" | "completed" | "failed";
export type CallSource = "web_demo" | "mobile_test" | "plivo";
export type AppointmentStatus =
  | "confirmed"
  | "rescheduled"
  | "cancelled"
  | "completed"
  | "no_show";

export interface UserProfile {
  id: number;
  business_id: number;
  name: string;
  email: string;
  phone_e164: string;
  role: string;
}

export interface AuthResponse {
  access_token: string;
  token_type: string;
  user: UserProfile;
  business: Business;
}

export interface Business {
  id: number;
  slug: string;
  name: string;
  vertical: string;
  address: string;
  city: string;
  region: RegionCode;
  currency: CurrencyCode;
  timezone: string;
  phone_e164: string;
  escalation_phone_e164: string;
  ai_enabled: boolean;
  after_hours_only: boolean;
  google_calendar_id: string | null;
  ics_token: string;
  ics_url?: string;
}

export interface BusinessHours {
  id: number;
  day_of_week: number; // 0=Mon .. 6=Sun
  open_time: string; // "09:30"
  close_time: string; // "20:00"
  is_closed: boolean;
}

export interface ServiceItem {
  id: number;
  name: string;
  description: string;
  duration_mins: number;
  price_amount: number;
  currency: CurrencyCode;
  active: boolean;
}

export interface StaffMember {
  id: number;
  name: string;
  role: string;
  languages: string;
  active: boolean;
}

export interface FaqEntry {
  id: number;
  question: string;
  answer: string;
  category: string;
  keywords: string;
}

export interface AgentConfig {
  assistant_name: string;
  default_language: string;
  supported_languages: string;
  greeting_en: string;
  greeting_hi: string;
  recording_disclosure_enabled: boolean;
  voice_id: string;
  llm_provider: string;
  stt_provider: string;
  tts_provider: string;
  max_call_seconds: number;
}

export interface TranscriptTurn {
  id: number;
  seq: number;
  speaker: "caller" | "agent" | "system";
  text: string;
  language: string;
  latency_ms: number | null;
  created_at: string;
}

export interface ToolInvocation {
  id: number;
  tool_name: string;
  args_json: string;
  result_json: string;
  duration_ms: number;
  success: boolean;
  created_at: string;
}

export interface CallRecord {
  id: number;
  source: CallSource;
  caller_phone_e164: string;
  caller_name: string | null;
  language_detected: string;
  status: CallStatus;
  outcome: CallOutcome;
  started_at: string;
  ended_at: string | null;
  duration_seconds: number;
  avg_latency_ms: number | null;
  summary: string | null;
  sentiment: string;
  consent_announced: boolean;
  followed_up: boolean;
  transcripts?: TranscriptTurn[];
  tool_invocations?: ToolInvocation[];
}

export interface Appointment {
  id: number;
  call_id: number | null;
  booking_code: string;
  service_id: number;
  service_name: string;
  staff_id: number | null;
  staff_name: string | null;
  customer_name: string;
  customer_phone_e164: string;
  start_time: string;
  end_time: string;
  status: AppointmentStatus;
  price_amount: number;
  currency: CurrencyCode;
  language: string;
  notes: string;
  created_at: string;
}

export interface AvailabilitySlot {
  start_time: string;
  end_time: string;
  label: string;
}

export interface NotificationOutboxItem {
  id: number;
  appointment_id: number | null;
  channel: "whatsapp" | "sms";
  recipient_phone: string;
  template: string;
  body: string;
  status: string;
  created_at: string;
}

export interface DashboardSummary {
  today_calls: number;
  total_calls: number;
  today_bookings: number;
  total_confirmed_bookings: number;
  escalated_calls: number;
  revenue_captured: number;
  currency: CurrencyCode;
  avg_latency_ms: number;
  active_calls: CallRecord[];
  daily_calls: Array<{ date: string; calls: number; bookings: number }>;
  language_breakdown: Array<{ language: string; count: number }>;
  recent_calls: CallRecord[];
  upcoming_bookings: Appointment[];
  runtime_mode: {
    llm_mode: string;
    stt_mode: string;
    tts_mode: string;
    telephony_provider: string;
    sarvam_configured: boolean;
    gemini_configured: boolean;
    plivo_configured: boolean;
    google_calendar_enabled: boolean;
  };
}

export interface DemoBusinessPublic {
  slug: string;
  name: string;
  vertical: string;
  city: string;
  region: RegionCode;
  currency: CurrencyCode;
  timezone: string;
  phone_e164: string;
  assistant_name: string;
  services: ServiceItem[];
  sample_scenarios: Array<{
    id: string;
    label: string;
    language: string;
    prompt: string;
  }>;
  runtime_mode: {
    llm_mode: string;
    gemini_configured: boolean;
    sarvam_configured: boolean;
    plivo_configured: boolean;
  };
}

export interface IntegrationsStatus {
  llm_provider: string;
  gemini_configured: boolean;
  openai_configured: boolean;
  groq_configured: boolean;
  sarvam_configured: boolean;
  plivo_configured: boolean;
  plivo_phone_number: string | null;
  plivo_webhook_url: string;
  google_calendar_enabled: boolean;
  ics_feed_url: string;
  notification_provider: string;
}

export type RealtimeEvent =
  | { type: "call.started"; payload: CallRecord }
  | { type: "call.transcript"; payload: { call_id: number; turn: TranscriptTurn } }
  | { type: "call.tool_called"; payload: { call_id: number; tool: ToolInvocation } }
  | { type: "call.ended"; payload: CallRecord }
  | { type: "booking.created"; payload: Appointment }
  | { type: "booking.updated"; payload: Appointment }
  | { type: "escalation.requested"; payload: { call_id: number; reason: string; urgency: string; caller_phone: string } };
