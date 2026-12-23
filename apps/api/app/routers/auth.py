from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.auth import create_access_token, get_current_user, verify_password
from app.config import get_settings
from app.db import get_db
from app.models import Business, User
from app.schemas import AuthResponse, BusinessOut, LoginRequest, OtpRequest, OtpVerifyRequest, UserOut

router = APIRouter(prefix="/api/auth", tags=["auth"])


def _business_out(business: Business) -> BusinessOut:
    settings = get_settings()
    out = BusinessOut.model_validate(business)
    out.ics_url = f"{settings.public_api_url}/api/calendar/{business.slug}.ics?token={business.ics_token}"
    return out


@router.post("/demo", response_model=AuthResponse)
def demo_login(db: Session = Depends(get_db)):
    user = db.execute(select(User).order_by(User.id)).scalars().first()
    if not user:
        raise HTTPException(status_code=500, detail="Demo user not seeded")
    business = db.get(Business, user.business_id)
    token = create_access_token(user.id, business.id)
    return AuthResponse(access_token=token, user=UserOut.model_validate(user), business=_business_out(business))


@router.post("/login", response_model=AuthResponse)
def login(payload: LoginRequest, db: Session = Depends(get_db)):
    user = db.execute(select(User).where(User.email == payload.email.lower().strip())).scalar_one_or_none()
    if not user or not verify_password(payload.password, user.password_hash):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid email or password")
    business = db.get(Business, user.business_id)
    token = create_access_token(user.id, business.id)
    return AuthResponse(access_token=token, user=UserOut.model_validate(user), business=_business_out(business))


@router.post("/otp/request")
def request_otp(payload: OtpRequest):
    # Prototype mock OTP flow for India (+91) and US (+1) phone login
    return {"sent": True, "demo_otp": "123456", "phone_e164": payload.phone_e164}


@router.post("/otp/verify", response_model=AuthResponse)
def verify_otp(payload: OtpVerifyRequest, db: Session = Depends(get_db)):
    if payload.otp.strip() != "123456":
        raise HTTPException(status_code=400, detail="Invalid OTP. Use demo code 123456.")
    user = db.execute(select(User).order_by(User.id)).scalars().first()
    business = db.get(Business, user.business_id)
    token = create_access_token(user.id, business.id)
    return AuthResponse(access_token=token, user=UserOut.model_validate(user), business=_business_out(business))


@router.get("/me")
def me(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    business = db.get(Business, user.business_id)
    return {"user": UserOut.model_validate(user), "business": _business_out(business)}
