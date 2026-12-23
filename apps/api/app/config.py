from functools import lru_cache
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=(".env", "../../.env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    app_env: str = "development"
    secret_key: str = "change-me-in-production-voiceaura-dev-secret"
    access_token_expire_minutes: int = 60 * 24 * 7  # 7 days for prototype convenience
    database_url: str = "sqlite:///./data/voiceaura.db"
    cors_origins: str = (
        "http://localhost:3000,http://127.0.0.1:3000,"
        "http://localhost:8081,http://localhost:19006"
    )
    default_region: str = "IN"
    public_api_url: str = "http://localhost:8000"

    # LLM settings: auto | simulator | gemini | openai | groq
    llm_provider: str = "auto"
    gemini_api_key: str = ""
    gemini_model: str = "gemini-2.5-flash"
    openai_api_key: str = ""
    openai_model: str = "gpt-4o-mini"
    groq_api_key: str = ""
    groq_model: str = "llama-3.3-70b-versatile"

    # Sarvam AI (optional, ready for Indian streaming STT/TTS)
    sarvam_api_key: str = ""
    sarvam_stt_model: str = "saarika:v2.5"
    sarvam_tts_model: str = "bulbul:v2"
    sarvam_tts_voice: str = "anushka"

    # Plivo Telephony (primary provider for India & US)
    plivo_auth_id: str = ""
    plivo_auth_token: str = ""
    plivo_phone_number: str = ""
    plivo_stream_wss_url: str = "wss://your-domain.example/ws/telephony/plivo"

    # Google Calendar (optional)
    google_calendar_enabled: bool = False
    google_client_id: str = ""
    google_client_secret: str = ""
    google_refresh_token: str = ""
    google_calendar_id: str = "primary"

    # Notifications (mock | msg91 | meta_whatsapp)
    notification_provider: str = "mock"
    msg91_auth_key: str = ""
    meta_whatsapp_token: str = ""
    meta_whatsapp_phone_number_id: str = ""

    @property
    def cors_origin_list(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]

    @property
    def resolved_llm_mode(self) -> str:
        pref = (self.llm_provider or "auto").lower()
        if pref == "simulator":
            return "simulator"
        if pref == "gemini" and self.gemini_api_key:
            return "gemini"
        if pref == "openai" and self.openai_api_key:
            return "openai"
        if pref == "groq" and self.groq_api_key:
            return "groq"
        if pref == "auto":
            if self.gemini_api_key:
                return "gemini"
            if self.openai_api_key:
                return "openai"
            if self.groq_api_key:
                return "groq"
        return "simulator"


@lru_cache
def get_settings() -> Settings:
    return Settings()
