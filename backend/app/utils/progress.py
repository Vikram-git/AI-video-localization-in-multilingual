import json
from collections import defaultdict
from typing import Any

import redis
from fastapi import WebSocket

from app.config import get_settings

settings = get_settings()


class ConnectionManager:
    def __init__(self) -> None:
        self.connections: dict[str, set[WebSocket]] = defaultdict(set)

    async def connect(self, job_id: str, websocket: WebSocket) -> None:
        await websocket.accept()
        self.connections[job_id].add(websocket)

    def disconnect(self, job_id: str, websocket: WebSocket) -> None:
        self.connections[job_id].discard(websocket)
        if not self.connections[job_id]:
            del self.connections[job_id]

    async def broadcast(self, job_id: str, payload: dict[str, Any]) -> None:
        sockets = list(self.connections.get(job_id, set()))
        for ws in sockets:
            await ws.send_json(payload)


manager = ConnectionManager()
redis_client = redis.Redis.from_url(settings.redis_url, decode_responses=True)


def publish_progress(job_id: str, payload: dict[str, Any]) -> None:
    redis_client.publish(f"job:{job_id}:progress", json.dumps(payload))
