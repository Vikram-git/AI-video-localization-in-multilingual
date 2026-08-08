import asyncio
import json
from contextlib import suppress

import redis
from fastapi import APIRouter, WebSocket, WebSocketDisconnect
from jose import JWTError, jwt

from app.config import get_settings
from app.utils.progress import manager

router = APIRouter(tags=["ws"])
settings = get_settings()


@router.websocket("/ws/{job_id}")
async def job_progress_ws(websocket: WebSocket, job_id: str, token: str | None = None) -> None:
    if not token:
        await websocket.close(code=4401)
        return
    try:
        jwt.decode(token, settings.jwt_secret, algorithms=["HS256"])
    except JWTError:
        await websocket.close(code=4401)
        return

    await manager.connect(job_id, websocket)
    pubsub_client = redis.Redis.from_url(settings.redis_url, decode_responses=True)
    pubsub = pubsub_client.pubsub()
    pubsub.subscribe(f"job:{job_id}:progress")
    try:
        while True:
            message = pubsub.get_message(ignore_subscribe_messages=True, timeout=1.0)
            if message and message.get("data"):
                await manager.broadcast(job_id, json.loads(message["data"]))
            # Periodically probe client socket for disconnects without blocking.
            with suppress(asyncio.TimeoutError):
                await asyncio.wait_for(websocket.receive_text(), timeout=0.05)
            await asyncio.sleep(0.05)
    except WebSocketDisconnect:
        manager.disconnect(job_id, websocket)
    finally:
        manager.disconnect(job_id, websocket)
        pubsub.unsubscribe()
        pubsub.close()
