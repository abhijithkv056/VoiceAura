from __future__ import annotations

from datetime import datetime, timezone
import time
from sqlalchemy.orm import Session

from app.models import AgentConfig, Business, Call, TranscriptTurn
from app.services.realtime import event_hub
from app.services.tools import ToolExecutor
from app.voice.llm_brain import HybridVoiceBrain
from app.voice.prompts import build_greeting


def serialize_call_summary(call: Call) -> dict:
    return {
        "id": call.id,
        "source": call.source,
        "caller_phone_e164": call.caller_phone_e164,
        "caller_name": call.caller_name,
        "language_detected": call.language_detected,
        "status": call.status,
        "outcome": call.outcome,
        "started_at": call.started_at.isoformat(),
        "ended_at": call.ended_at.isoformat() if call.ended_at else None,
        "duration_seconds": call.duration_seconds,
        "avg_latency_ms": call.avg_latency_ms,
        "summary": call.summary,
        "sentiment": call.sentiment,
        "consent_announced": call.consent_announced,
        "followed_up": call.followed_up,
    }


def _serialize_turn(turn: TranscriptTurn) -> dict:
    return {
        "id": turn.id,
        "seq": turn.seq,
        "speaker": turn.speaker,
        "text": turn.text,
        "language": turn.language,
        "latency_ms": turn.latency_ms,
        "created_at": turn.created_at.isoformat(),
    }


class LiveCallSession:
    def __init__(
        self,
        db: Session,
        business: Business,
        config: AgentConfig,
        source: str = "web_demo",
        caller_phone: str | None = None,
    ) -> None:
        self.db = db
        self.business = business
        self.config = config
        default_phone = "+14155550199" if business.region == "US" else "+919845012345"
        self.call = Call(
            business_id=business.id,
            source=source,
            caller_phone_e164=caller_phone or default_phone,
            language_detected=config.default_language,
            status="active",
            outcome="inquiry",
            consent_announced=config.recording_disclosure_enabled,
        )
        db.add(self.call)
        db.commit()
        db.refresh(self.call)

        self.seq = 0
        self.latencies: list[int] = []
        self.tools = ToolExecutor(db, business, call_id=self.call.id)
        self.brain = HybridVoiceBrain(business, config, self.tools)

    async def start(self) -> dict:
        await event_hub.broadcast(
            self.business.id, "call.started", serialize_call_summary(self.call)
        )
        greeting = build_greeting(self.business, self.config, self.config.default_language)
        turn = self._save_turn("agent", greeting, self.config.default_language, latency_ms=140)
        await event_hub.broadcast(
            self.business.id,
            "call.transcript",
            {"call_id": self.call.id, "turn": _serialize_turn(turn)},
        )
        return {
            "event": "session.started",
            "call_id": self.call.id,
            "assistant_name": self.config.assistant_name,
            "business_name": self.business.name,
            "llm_mode": self.brain.mode,
            "greeting": greeting,
            "consent_announced": self.config.recording_disclosure_enabled,
            "turn": _serialize_turn(turn),
        }

    def _save_turn(self, speaker: str, text: str, language: str, latency_ms: int | None = None) -> TranscriptTurn:
        self.seq += 1
        turn = TranscriptTurn(
            call_id=self.call.id,
            seq=self.seq,
            speaker=speaker,
            text=text,
            language=language,
            latency_ms=latency_ms,
        )
        self.db.add(turn)
        self.db.commit()
        self.db.refresh(turn)
        return turn

    async def handle_user_utterance(self, text: str) -> dict:
        started = time.perf_counter()
        caller_turn = self._save_turn("caller", text, self.call.language_detected)
        await event_hub.broadcast(
            self.business.id,
            "call.transcript",
            {"call_id": self.call.id, "turn": _serialize_turn(caller_turn)},
        )

        result = await self.brain.reply(text)
        latency_ms = max(25, int((time.perf_counter() - started) * 1000))
        self.latencies.append(latency_ms)

        self.call.language_detected = result["language"]
        if result.get("outcome_hint") in ("booked", "rescheduled", "cancelled", "escalated"):
            self.call.outcome = result["outcome_hint"]
        if result.get("outcome_hint") == "escalated":
            self.call.sentiment = "urgent"
        self.call.avg_latency_ms = int(sum(self.latencies) / len(self.latencies))

        agent_turn = self._save_turn("agent", result["text"], result["language"], latency_ms=latency_ms)
        self.db.commit()
        self.db.refresh(self.call)

        await event_hub.broadcast(
            self.business.id,
            "call.transcript",
            {"call_id": self.call.id, "turn": _serialize_turn(agent_turn)},
        )

        return {
            "event": "assistant.reply",
            "call_id": self.call.id,
            "text": result["text"],
            "language": result["language"],
            "latency_ms": latency_ms,
            "outcome": self.call.outcome,
            "booking_code": result.get("booking_code"),
            "provider": result.get("provider", self.brain.mode),
            "tools": [
                {
                    "tool_name": t["tool_name"],
                    "args": t["args"],
                    "result": t["result"],
                    "duration_ms": t["duration_ms"],
                    "success": t["success"],
                }
                for t in result.get("tools", [])
            ],
            "turn": _serialize_turn(agent_turn),
        }

    async def end(self) -> dict:
        now = datetime.now(timezone.utc)
        self.call.status = "completed"
        self.call.ended_at = now
        started_at = self.call.started_at if self.call.started_at.tzinfo else self.call.started_at.replace(tzinfo=timezone.utc)
        self.call.duration_seconds = max(8, int((now - started_at).total_seconds()))
        if not self.call.summary:
            outcome_label = self.call.outcome.replace("_", " ").title()
            self.call.summary = (
                f"Inbound {self.call.source.replace('_', ' ')} handled by {self.config.assistant_name} "
                f"in {self.call.language_detected}. Outcome: {outcome_label}."
            )
        self.db.commit()
        self.db.refresh(self.call)
        summary = serialize_call_summary(self.call)
        await event_hub.broadcast(self.business.id, "call.ended", summary)
        return {"event": "session.ended", "call": summary}
