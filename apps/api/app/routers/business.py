from fastapi import APIRouter, Depends, HTTPException, Response
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.auth import get_current_user
from app.config import get_settings
from app.db import get_db
from app.models import AgentConfig, Business, BusinessHours, Faq, Service, Staff, User
from app.schemas import (
    AgentConfigOut,
    AgentConfigPatch,
    ApplyTemplateRequest,
    BusinessHoursOut,
    BusinessHoursUpdate,
    BusinessOut,
    BusinessPatch,
    FaqCreate,
    FaqOut,
    ServiceCreate,
    ServiceOut,
    StaffOut,
)
from app.seed import apply_business_template

router = APIRouter(tags=["business"])


def _business_out(b: Business) -> BusinessOut:
    settings = get_settings()
    out = BusinessOut.model_validate(b)
    out.ics_url = f"{settings.public_api_url}/api/calendar/{b.slug}.ics?token={b.ics_token}"
    return out


@router.get("/api/public/demo-business")
def public_demo_business(db: Session = Depends(get_db)):
    settings = get_settings()
    business = db.execute(select(Business).order_by(Business.id)).scalars().first()
    if not business:
        raise HTTPException(status_code=404, detail="Demo business not initialized")
    services = db.execute(
        select(Service).where(Service.business_id == business.id, Service.active.is_(True))
    ).scalars().all()
    cfg = business.agent_config

    if business.region == "US":
        scenarios = [
            {"id": "book", "label": "Book oil change", "language": "en-US", "prompt": "Hi, can I book a Full Synthetic Oil Change tomorrow at 11 AM?"},
            {"id": "price", "label": "Ask pricing", "language": "en-US", "prompt": "How much is a brake inspection and do you offer same-day service?"},
            {"id": "resched", "label": "Reschedule booking", "language": "en-US", "prompt": "I need to reschedule my appointment VA-1041 to tomorrow evening."},
            {"id": "urgent", "label": "Urgent escalation", "language": "en-US", "prompt": "My AC stopped working completely, I need to speak to a human manager urgently."},
        ]
    else:
        scenarios = [
            {"id": "hinglish", "label": "Hinglish booking", "language": "hinglish", "prompt": "Kal shaam 5 baje dental cleaning ka slot book karna hai"},
            {"id": "fee", "label": "Fee & UPI inquiry", "language": "en-IN", "prompt": "What are your consultation fees and do you accept UPI?"},
            {"id": "resched", "label": "Reschedule VA-1041", "language": "en-IN", "prompt": "Can I reschedule booking VA-1041 to tomorrow evening?"},
            {"id": "emergency", "label": "Emergency escalation", "language": "en-IN", "prompt": "I have severe tooth pain and swelling, please connect me to a human doctor."},
        ]

    return {
        "slug": business.slug,
        "name": business.name,
        "vertical": business.vertical,
        "city": business.city,
        "region": business.region,
        "currency": business.currency,
        "timezone": business.timezone,
        "phone_e164": business.phone_e164,
        "assistant_name": cfg.assistant_name if cfg else "Aria",
        "services": [ServiceOut.model_validate(s).model_dump() for s in services],
        "sample_scenarios": scenarios,
        "runtime_mode": {
            "llm_mode": settings.resolved_llm_mode,
            "gemini_configured": bool(settings.gemini_api_key),
            "sarvam_configured": bool(settings.sarvam_api_key),
            "plivo_configured": bool(settings.plivo_auth_id and settings.plivo_auth_token),
        },
    }


@router.get("/api/business")
def get_business_details(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    b = db.get(Business, user.business_id)
    hours = db.execute(
        select(BusinessHours).where(BusinessHours.business_id == b.id).order_by(BusinessHours.day_of_week)
    ).scalars().all()
    services = db.execute(select(Service).where(Service.business_id == b.id)).scalars().all()
    staff = db.execute(select(Staff).where(Staff.business_id == b.id)).scalars().all()
    faqs = db.execute(select(Faq).where(Faq.business_id == b.id)).scalars().all()
    return {
        "business": _business_out(b),
        "hours": [BusinessHoursOut.model_validate(h) for h in hours],
        "services": [ServiceOut.model_validate(s) for s in services],
        "staff": [StaffOut.model_validate(st) for st in staff],
        "faqs": [FaqOut.model_validate(f) for f in faqs],
        "agent_config": AgentConfigOut.model_validate(b.agent_config),
    }


@router.patch("/api/business", response_model=BusinessOut)
def update_business(
    patch: BusinessPatch,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    b = db.get(Business, user.business_id)
    for k, v in patch.model_dump(exclude_none=True).items():
        setattr(b, k, v)
    db.commit()
    db.refresh(b)
    return _business_out(b)


@router.put("/api/business/hours", response_model=list[BusinessHoursOut])
def update_hours(
    items: list[BusinessHoursUpdate],
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    for item in items:
        row = db.execute(
            select(BusinessHours).where(
                BusinessHours.business_id == user.business_id,
                BusinessHours.day_of_week == item.day_of_week,
            )
        ).scalar_one_or_none()
        if row:
            row.open_time = item.open_time
            row.close_time = item.close_time
            row.is_closed = item.is_closed
        else:
            db.add(BusinessHours(business_id=user.business_id, **item.model_dump()))
    db.commit()
    rows = db.execute(
        select(BusinessHours)
        .where(BusinessHours.business_id == user.business_id)
        .order_by(BusinessHours.day_of_week)
    ).scalars().all()
    return [BusinessHoursOut.model_validate(r) for r in rows]


@router.post("/api/business/apply-template")
def apply_template(
    payload: ApplyTemplateRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if payload.template not in ("clinic", "salon", "auto_service"):
        raise HTTPException(status_code=400, detail="Unknown template")
    b = db.get(Business, user.business_id)
    apply_business_template(db, b, payload.template)
    return {"applied": payload.template, "business": _business_out(b)}


@router.get("/api/services", response_model=list[ServiceOut])
def list_services(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    rows = db.execute(select(Service).where(Service.business_id == user.business_id)).scalars().all()
    return [ServiceOut.model_validate(r) for r in rows]


@router.post("/api/services", response_model=ServiceOut)
def create_service(
    payload: ServiceCreate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    b = db.get(Business, user.business_id)
    svc = Service(business_id=b.id, currency=b.currency, **payload.model_dump())
    db.add(svc)
    db.commit()
    db.refresh(svc)
    return ServiceOut.model_validate(svc)


@router.delete("/api/services/{service_id}", status_code=204)
def delete_service(
    service_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    svc = db.execute(
        select(Service).where(Service.id == service_id, Service.business_id == user.business_id)
    ).scalar_one_or_none()
    if not svc:
        raise HTTPException(status_code=404, detail="Service not found")
    svc.active = False
    db.commit()
    return Response(status_code=204)


@router.get("/api/faqs", response_model=list[FaqOut])
def list_faqs(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    rows = db.execute(select(Faq).where(Faq.business_id == user.business_id)).scalars().all()
    return [FaqOut.model_validate(r) for r in rows]


@router.post("/api/faqs", response_model=FaqOut)
def create_faq(
    payload: FaqCreate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    faq = Faq(business_id=user.business_id, **payload.model_dump())
    db.add(faq)
    db.commit()
    db.refresh(faq)
    return FaqOut.model_validate(faq)


@router.delete("/api/faqs/{faq_id}", status_code=204)
def delete_faq(
    faq_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    faq = db.execute(
        select(Faq).where(Faq.id == faq_id, Faq.business_id == user.business_id)
    ).scalar_one_or_none()
    if not faq:
        raise HTTPException(status_code=404, detail="FAQ not found")
    db.delete(faq)
    db.commit()
    return Response(status_code=204)


@router.get("/api/agent-config", response_model=AgentConfigOut)
def get_agent_config(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    cfg = db.execute(
        select(AgentConfig).where(AgentConfig.business_id == user.business_id)
    ).scalar_one()
    return AgentConfigOut.model_validate(cfg)


@router.patch("/api/agent-config", response_model=AgentConfigOut)
def patch_agent_config(
    patch: AgentConfigPatch,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    cfg = db.execute(
        select(AgentConfig).where(AgentConfig.business_id == user.business_id)
    ).scalar_one()
    for k, v in patch.model_dump(exclude_none=True).items():
        setattr(cfg, k, v)
    db.commit()
    db.refresh(cfg)
    return AgentConfigOut.model_validate(cfg)
