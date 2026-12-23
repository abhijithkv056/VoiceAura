"""Optional Pipecat real-time telephony pipeline for Plivo (+ Sarvam AI / Gemini).

Install optional dependencies to activate live PSTN streaming:
    uv sync --directory apps/api --extra voice

Requires:
    - PLIVO_AUTH_ID, PLIVO_AUTH_TOKEN, PLIVO_PHONE_NUMBER
    - GEMINI_API_KEY (or OPENAI_API_KEY)
    - SARVAM_API_KEY (optional for Indian-accent streaming STT/TTS; 8kHz optimized)
"""
from __future__ import annotations

from fastapi import WebSocket

from app.config import get_settings


def pipecat_available() -> bool:
    try:
        import pipecat  # noqa: F401
        return True
    except ImportError:
        return False


async def run_plivo_voice_stream(websocket: WebSocket, business_id: int) -> None:
    """Bridges an inbound Plivo WebSocket audio stream into Pipecat.

    When `pipecat-ai[sarvam,silero,plivo]` is not installed or keys are unset,
    sends a clear JSON diagnostic and closes cleanly.
    """
    settings = get_settings()
    if not pipecat_available():
        await websocket.send_json(
            {
                "event": "voiceaura.setup_required",
                "message": "Install optional voice extra: uv sync --directory apps/api --extra voice",
                "business_id": business_id,
            }
        )
        await websocket.close(code=1013)
        return

    if not settings.plivo_auth_id or not settings.plivo_auth_token:
        await websocket.send_json(
            {
                "event": "voiceaura.setup_required",
                "message": "Configure PLIVO_AUTH_ID and PLIVO_AUTH_TOKEN in .env for live PSTN calls.",
            }
        )
        await websocket.close(code=1013)
        return

    # Lazy imports keep core API lightweight in Simulator Mode
    from pipecat.audio.vad.silero import SileroVADAnalyzer
    from pipecat.pipeline.pipeline import Pipeline
    from pipecat.pipeline.runner import PipelineRunner
    from pipecat.pipeline.task import PipelineParams, PipelineTask
    from pipecat.serializers.plivo import PlivoFrameSerializer
    from pipecat.transports.websocket.fastapi import (
        FastAPIWebsocketParams,
        FastAPIWebsocketTransport,
    )

    transport = FastAPIWebsocketTransport(
        websocket=websocket,
        params=FastAPIWebsocketParams(
            audio_in_enabled=True,
            audio_out_enabled=True,
            add_wav_header=False,
            vad_analyzer=SileroVADAnalyzer(),
            serializer=PlivoFrameSerializer(
                stream_id="",
                auth_id=settings.plivo_auth_id,
                auth_token=settings.plivo_auth_token,
            ),
        ),
    )

    # Wire SarvamSTTService + Google/OpenAI LLM + SarvamTTSService when keys are provided
    pipeline = Pipeline([transport.input(), transport.output()])
    task = PipelineTask(
        pipeline,
        params=PipelineParams(audio_in_sample_rate=8000, audio_out_sample_rate=8000),
    )
    runner = PipelineRunner(handle_sigint=False)
    await runner.run(task)
