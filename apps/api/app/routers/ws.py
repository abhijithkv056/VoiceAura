import json
from fastapi import APIRouter, Query, WebSocket, WebSocketDisconnect
from sqlalchemy import select

from app.auth import decode_access_token
from app.db import SessionLocal
from app.models import Business, User
from app.services.realtime import event_hub
from app.voice.pipecat_pipeline import run_plivo_voice_stream
from app.voice.session import LiveCallSession

router = APIRouter(tags=["websockets"])


@router.websocket("/ws/demo-call")
async def ws_demo_call(
    websocket: WebSocket,
    source: str = Query(default="web_demo"),
    caller_phone: str | None = Query(default=None),
):
    """Real-time interactive AI receptionist session used by both Website Demo and Mobile Test Call."""
    await websocket.accept()
    db = SessionLocal()
    session: LiveCallSession | None = None
    try:
        business = db.execute(select(Business).order_by(Business.id)).scalars().first()
        if not business or not business.agent_config:
            await websocket.send_json({"event": "error", "message": "Demo business not configured"})
            await websocket.close()
            return

        session = LiveCallSession(
            db, business, business.agent_config, source=source, caller_phone=caller_phone
        )
        start_payload = await session.start()
        await websocket.send_json(start_payload)

        while True:
            raw = await websocket.receive_text()
            try:
                data = json.loads(raw)
            except json.JSONDecodeError:
                data = {"type": "user_message", "text": raw}

            msg_type = data.get("type", "user_message")
            if msg_type == "end_call":
                ended = await session.end()
                await websocket.send_json(ended)
                session = None
                break
            if msg_type == "user_message":
                text = (data.get("text") or "").strip()
                if not text:
                    continue
                reply = await session.handle_user_utterance(text)
                await websocket.send_json(reply)
    except WebSocketDisconnect:
        if session is not None:
            await session.end()
    finally:
        db.close()


@router.websocket("/ws/dashboard")
async def ws_dashboard(websocket: WebSocket, token: str = Query(...)):
    """Real-time event stream pushing live call transcripts, tool calls & new bookings."""
    try:
        payload = decode_access_token(token)
        business_id = int(payload["business_id"])
    except Exception:
        await websocket.close(code=1008)
        return

    await event_hub.connect(business_id, websocket)
    try:
        await websocket.send_json({"type": "connected", "payload": {"business_id": business_id}})
        while True:
            # Keep-alive ping handler
            text = await websocket.receive_text()
            if text == "ping":
                await websocket.send_text('{"type":"pong"}')
    except WebSocketDisconnect:
        event_hub.disconnect(business_id, websocket)


@router.websocket("/ws/telephony/plivo")
async def ws_telephony_plivo(websocket: WebSocket):
    """Inbound Plivo Audio Stream WebSocket endpoint (uses Pipecat when voice extra is installed)."""
    await websocket.accept()
    db = SessionLocal()
    try:
        business = db.execute(select(Business).order_by(Business.id)).scalars().first()
        business_id = business.id if business else 1
    finally:
        db.close()
    await run_plivo_voice_stream(websocket, business_id)
