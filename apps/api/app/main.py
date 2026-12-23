from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import get_settings
from app.db import Base, SessionLocal, engine
from app.routers import auth, bookings, business, calls, dashboard, integrations, ws
from app.seed import seed_database


@asynccontextmanager
async def lifespan(_app: FastAPI):
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        seed_database(db)
    finally:
        db.close()
    yield


settings = get_settings()

app = FastAPI(
    title="VoiceAura API",
    version="0.1.0",
    description="Real-time AI Voice Receptionist & Appointment Booking Assistant (India & US)",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_origin_regex=r"http://(localhost|127\.0\.0\.1|192\.168\.\d+\.\d+|10\.\d+\.\d+\.\d+)(:\d+)?",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/health")
def health():
    return {
        "status": "ok",
        "service": "voiceaura-api",
        "llm_mode": settings.resolved_llm_mode,
        "telephony_provider": "plivo",
        "sarvam_configured": bool(settings.sarvam_api_key),
    }


app.include_router(auth.router)
app.include_router(dashboard.router)
app.include_router(calls.router)
app.include_router(bookings.router)
app.include_router(business.router)
app.include_router(integrations.router)
app.include_router(ws.router)
