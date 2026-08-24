import random
import string
import uuid
from datetime import datetime, timezone

from fastapi import WebSocket
from redis import asyncio as aioredis
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import get_settings
from app.models.call import CallParticipant, CallRoom, CallRoomStatus, CallTranscript
from app.models.user import User

settings = get_settings()
redis_client = aioredis.from_url(settings.redis_url, decode_responses=True)


class ConnectionManager:
    def __init__(self) -> None:
        self.rooms: dict[str, dict[str, WebSocket]] = {}

    async def connect(self, room_id: str, participant_id: str, websocket: WebSocket) -> None:
        await websocket.accept()
        self.rooms.setdefault(room_id, {})[participant_id] = websocket

    async def disconnect(self, room_id: str, participant_id: str) -> None:
        room = self.rooms.get(room_id)
        if not room:
            return
        room.pop(participant_id, None)
        if not room:
            self.rooms.pop(room_id, None)

    async def broadcast_to_room(self, room_id: str, message: dict, exclude_id: str | None = None) -> None:
        room = self.rooms.get(room_id, {})
        for pid, ws in list(room.items()):
            if exclude_id and pid == exclude_id:
                continue
            try:
                await ws.send_json(message)
            except Exception:
                await self.disconnect(room_id, pid)

    async def send_to_participant(self, room_id: str, participant_id: str, message: dict) -> None:
        room = self.rooms.get(room_id, {})
        ws = room.get(participant_id)
        if not ws:
            return
        try:
            await ws.send_json(message)
        except Exception:
            await self.disconnect(room_id, participant_id)


manager = ConnectionManager()


def _gen_room_code() -> str:
    alphabet = string.ascii_uppercase + string.digits
    return "".join(random.choices(alphabet, k=8))


async def create_room(session: AsyncSession, user: User) -> CallRoom:
    for _ in range(10):
        code = _gen_room_code()
        exists = await session.execute(select(CallRoom).where(CallRoom.room_code == code))
        if exists.scalar_one_or_none() is not None:
            continue
        room = CallRoom(room_code=code, host_user_id=user.id, status=CallRoomStatus.waiting)
        session.add(room)
        await session.commit()
        await session.refresh(room)
        return room
    raise RuntimeError("Unable to create unique room code")


async def get_room_by_code(session: AsyncSession, room_code: str) -> CallRoom | None:
    result = await session.execute(select(CallRoom).where(CallRoom.room_code == room_code))
    return result.scalar_one_or_none()


async def join_room(
    session: AsyncSession, room: CallRoom, user: User | None, display_name: str, subtitle_lang: str
) -> CallParticipant:
    fallback = (user.name or user.email) if user else "Guest"
    participant = CallParticipant(
        room_id=room.id,
        user_id=user.id if user else None,
        display_name=display_name.strip() or fallback,
        subtitle_lang=subtitle_lang.lower(),
    )
    room.status = CallRoomStatus.active
    session.add(participant)
    await session.commit()
    await session.refresh(participant)
    await cache_participant_state(str(room.id), str(participant.id), participant.display_name, participant.subtitle_lang, muted=False)
    return participant


async def end_room(session: AsyncSession, room: CallRoom) -> None:
    room.status = CallRoomStatus.ended
    room.ended_at = datetime.now(timezone.utc)
    await session.commit()


async def list_transcripts(session: AsyncSession, room_id: uuid.UUID) -> list[CallTranscript]:
    result = await session.execute(
        select(CallTranscript).where(CallTranscript.room_id == room_id).order_by(CallTranscript.timestamp_ms.asc())
    )
    return list(result.scalars().all())


async def cache_participant_state(
    room_id: str, participant_id: str, display_name: str, subtitle_lang: str, muted: bool
) -> None:
    key = f"call:{room_id}:participant:{participant_id}"
    payload = {
        "display_name": display_name,
        "subtitle_lang": subtitle_lang.lower(),
        "muted": "1" if muted else "0",
        "joined_at": str(int(datetime.now(timezone.utc).timestamp())),
    }
    await redis_client.hset(key, mapping=payload)
    await redis_client.expire(key, settings.call_room_ttl_seconds)
    participants_key = f"call:{room_id}:participants"
    await redis_client.sadd(participants_key, participant_id)
    await redis_client.expire(participants_key, settings.call_room_ttl_seconds)


async def update_participant_lang(room_id: str, participant_id: str, subtitle_lang: str) -> None:
    key = f"call:{room_id}:participant:{participant_id}"
    await redis_client.hset(key, "subtitle_lang", subtitle_lang.lower())
    await redis_client.expire(key, settings.call_room_ttl_seconds)


async def update_participant_muted(room_id: str, participant_id: str, muted: bool) -> None:
    key = f"call:{room_id}:participant:{participant_id}"
    await redis_client.hset(key, "muted", "1" if muted else "0")
    await redis_client.expire(key, settings.call_room_ttl_seconds)


async def get_participant_state(room_id: str, participant_id: str) -> dict[str, str]:
    key = f"call:{room_id}:participant:{participant_id}"
    return await redis_client.hgetall(key)


async def get_room_participant_ids(room_id: str) -> list[str]:
    return [pid for pid in await redis_client.smembers(f"call:{room_id}:participants")]


async def remove_participant(room_id: str, participant_id: str) -> None:
    key = f"call:{room_id}:participant:{participant_id}"
    await redis_client.delete(key)
    await redis_client.srem(f"call:{room_id}:participants", participant_id)
