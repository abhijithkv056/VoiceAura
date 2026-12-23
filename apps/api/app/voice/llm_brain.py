"""OpenAI-compatible LLM tool-calling brain (Gemini 2.5 Flash primary, OpenAI/Groq optional).

Automatically falls back to SimulatorBrain when no API key is configured or if a network
error occurs during prototype testing.
"""
from __future__ import annotations

import json
import httpx

from app.config import get_settings
from app.models import AgentConfig, Business
from app.services.tools import TOOL_DECLARATIONS, ToolExecutor
from app.voice.prompts import build_system_prompt
from app.voice.simulator_brain import SimulatorBrain, detect_language


def _provider_endpoint(mode: str) -> tuple[str, str, str] | None:
    settings = get_settings()
    if mode == "gemini" and settings.gemini_api_key:
        return (
            "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions",
            settings.gemini_api_key,
            settings.gemini_model,
        )
    if mode == "openai" and settings.openai_api_key:
        return (
            "https://api.openai.com/v1/chat/completions",
            settings.openai_api_key,
            settings.openai_model,
        )
    if mode == "groq" and settings.groq_api_key:
        return (
            "https://api.groq.com/openai/v1/chat/completions",
            settings.groq_api_key,
            settings.groq_model,
        )
    return None


class HybridVoiceBrain:
    def __init__(self, business: Business, config: AgentConfig, tool_executor: ToolExecutor) -> None:
        self.business = business
        self.config = config
        self.tools = tool_executor
        self.simulator = SimulatorBrain(business, tool_executor)
        self.messages: list[dict] = [
            {"role": "system", "content": build_system_prompt(business, config)}
        ]
        settings = get_settings()
        self.mode = settings.resolved_llm_mode
        if config.llm_provider in ("gemini", "openai", "groq", "simulator"):
            if config.llm_provider == "simulator":
                self.mode = "simulator"
            elif _provider_endpoint(config.llm_provider):
                self.mode = config.llm_provider

    async def reply(self, user_text: str) -> dict:
        endpoint_info = _provider_endpoint(self.mode)
        if not endpoint_info:
            return await self.simulator.reply(user_text)

        url, api_key, model = endpoint_info
        self.messages.append({"role": "user", "content": user_text})
        executed_tools: list[dict] = []
        outcome_hint: str | None = None
        booking_code: str | None = None

        try:
            async with httpx.AsyncClient(timeout=20.0) as client:
                for _ in range(4):
                    resp = await client.post(
                        url,
                        headers={
                            "Authorization": f"Bearer {api_key}",
                            "Content-Type": "application/json",
                        },
                        json={
                            "model": model,
                            "messages": self.messages,
                            "tools": TOOL_DECLARATIONS,
                            "temperature": 0.4,
                        },
                    )
                    resp.raise_for_status()
                    data = resp.json()
                    msg = data["choices"][0]["message"]
                    tool_calls = msg.get("tool_calls") or []
                    if not tool_calls:
                        final_text = (msg.get("content") or "").strip()
                        self.messages.append({"role": "assistant", "content": final_text})
                        return {
                            "text": final_text,
                            "language": detect_language(user_text),
                            "tools": executed_tools,
                            "outcome_hint": outcome_hint or "inquiry",
                            "booking_code": booking_code,
                            "provider": self.mode,
                        }

                    self.messages.append(msg)
                    for tc in tool_calls:
                        fn_name = tc["function"]["name"]
                        try:
                            args = json.loads(tc["function"].get("arguments") or "{}")
                        except json.JSONDecodeError:
                            args = {}
                        entry = await self.tools.execute(fn_name, args)
                        executed_tools.append(entry)
                        if fn_name == "book_appointment" and entry["result"].get("booked"):
                            outcome_hint = "booked"
                            booking_code = entry["result"].get("booking_code")
                        elif fn_name == "reschedule_appointment" and entry["result"].get("rescheduled"):
                            outcome_hint = "rescheduled"
                            booking_code = entry["result"].get("booking_code")
                        elif fn_name == "cancel_appointment" and entry["result"].get("cancelled"):
                            outcome_hint = "cancelled"
                        elif fn_name == "transfer_to_human":
                            outcome_hint = "escalated"

                        self.messages.append(
                            {
                                "role": "tool",
                                "tool_call_id": tc["id"],
                                "content": json.dumps(entry["result"], default=str),
                            }
                        )
        except Exception:
            # Graceful fallback so demo never breaks even if quota/network drops
            fallback = await self.simulator.reply(user_text)
            fallback["provider"] = "simulator_fallback"
            return fallback

        return await self.simulator.reply(user_text)
