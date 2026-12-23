from collections import defaultdict
import json
from fastapi import WebSocket


class DashboardEventHub:
    """In-memory WebSocket pub/sub for real-time mobile & web dashboard updates."""

    def __init__(self) -> None:
        self._connections: dict[int, set[WebSocket]] = defaultdict(set)

    async def connect(self, business_id: int, ws: WebSocket) -> None:
        await ws.accept()
        self._connections[business_id].add(ws)

    def disconnect(self, business_id: int, ws: WebSocket) -> None:
        if business_id in self._connections:
            self._connections[business_id].discard(ws)
            if not self._connections[business_id]:
                del self._connections[business_id]

    async def broadcast(self, business_id: int, event_type: str, payload: dict) -> None:
        targets = list(self._connections.get(business_id, set()))
        if not targets:
            return
        message = json.dumps({"type": event_type, "payload": payload}, default=str)
        dead: list[WebSocket] = []
        for ws in targets:
            try:
                await ws.send_text(message)
            except Exception:
                dead.append(ws)
        for ws in dead:
            self.disconnect(business_id, ws)


event_hub = DashboardEventHub()
