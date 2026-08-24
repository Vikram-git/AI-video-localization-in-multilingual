import asyncio
import json
import uuid
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, WebSocket, WebSocketDisconnect, status
from jose import JWTError, jwt
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import get_settings
from app.database import get_db
from app.models.call import CallParticipant, CallRoom, CallRoomStatus
from app.models.user import User
from app.schemas.call import (
    CallJoinRequest,
    CallJoinResponse,
    CallRoomCreateResponse,
    CallRoomPreview,
    CallRoomRead,
    CallTranscriptRead,
)
from app.services.auth_service import create_access_token, create_call_token
from app.services.call_service import (
    create_room,
    end_room,
    get_participant_state,
    get_room_by_code,
    get_room_participant_ids,
    join_room,
    list_transcripts,
    manager,
    remove_participant,
    update_participant_lang,
    update_participant_muted,
)
from app.deps import get_current_user, get_current_user_optional

router = APIRouter(prefix="/call", tags=["call"])
settings = get_settings()


@router.post("/rooms", response_model=CallRoomCreateResponse)
async def create_call_room(
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
) -> CallRoomCreateResponse:
    room = await create_room(db, user)
    return CallRoomCreateResponse(
        room_id=room.id,
        room_code=room.room_code,
        join_path=f"/join/{room.room_code}",
    )


@router.get("/ice-servers")
async def ice_servers(_: User = Depends(get_current_user)) -> dict:
    servers = [{"urls": settings.stun_server}]
    if settings.turn_server:
        servers.append(
            {
                "urls": settings.turn_server,
                "username": settings.turn_username,
                "credential": settings.turn_credential,
            }
        )
    return {"ice_servers": servers}


@router.get("/rooms/{code}/preview", response_model=CallRoomPreview)
async def preview_call_room(code: str, db: AsyncSession = Depends(get_db)) -> CallRoomPreview:
    room = await get_room_by_code(db, code.upper())
    if not room:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"error": "Not Found", "detail": "Room not found", "code": "CALL_ROOM_NOT_FOUND"},
        )
    return CallRoomPreview(room_code=room.room_code, status=room.status, join_path=f"/join/{room.room_code}")


@router.get("/rooms/{code}", response_model=CallRoomRead)
async def get_call_room(
    code: str,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_current_user),
) -> CallRoomRead:
    room = await get_room_by_code(db, code.upper())
    if not room:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"error": "Not Found", "detail": "Room not found", "code": "CALL_ROOM_NOT_FOUND"},
        )
    return CallRoomRead.model_validate(room)


@router.post("/rooms/{code}/join", response_model=CallJoinResponse)
async def join_call_room(
    code: str,
    payload: CallJoinRequest,
    db: AsyncSession = Depends(get_db),
    user: User | None = Depends(get_current_user_optional),
) -> CallJoinResponse:
    room = await get_room_by_code(db, code.upper())
    if not room:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"error": "Not Found", "detail": "Room not found", "code": "CALL_ROOM_NOT_FOUND"},
        )
    if room.status == CallRoomStatus.ended:
        raise HTTPException(
            status_code=status.HTTP_410_GONE,
            detail={"error": "Call ended", "detail": "This call has already ended.", "code": "CALL_ROOM_ENDED"},
        )
    participant = await join_room(db, room, user, payload.display_name, payload.subtitle_lang)
    token = create_access_token(str(user.id)) if user else create_call_token(str(participant.id), str(room.id))
    return CallJoinResponse(
        participant_id=participant.id,
        token=token,
        room_id=room.id,
        room_code=room.room_code,
    )


@router.delete("/rooms/{room_id}")
async def end_call_room(
    room_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
) -> dict:
    room = await db.get(CallRoom, room_id)
    if not room:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"error": "Not Found", "detail": "Room not found", "code": "CALL_ROOM_NOT_FOUND"},
        )
    if room.host_user_id and room.host_user_id != user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail={"error": "Forbidden", "detail": "Only host can end call", "code": "CALL_END_FORBIDDEN"},
        )
    await end_room(db, room)
    await manager.broadcast_to_room(str(room.id), {"type": "call_ended", "transcript_url": f"/api/v1/call/rooms/{room.id}/transcript"})
    return {"ok": True}


@router.get("/rooms/{room_id}/transcript", response_model=list[CallTranscriptRead])
async def get_call_transcript(
    room_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_current_user),
) -> list[CallTranscriptRead]:
    transcripts = await list_transcripts(db, room_id)
    return [CallTranscriptRead.model_validate(item) for item in transcripts]


@router.websocket("/ws/{room_id}")
async def call_ws(websocket: WebSocket, room_id: str, token: str | None = None, participant_id: str | None = None) -> None:
    if not token or not participant_id:
        await websocket.close(code=4401)
        return
    try:
        jwt.decode(token, settings.jwt_secret, algorithms=["HS256"])
        uuid.UUID(participant_id)
        uuid.UUID(room_id)
    except (JWTError, ValueError):
        await websocket.close(code=4401)
        return

    await manager.connect(room_id, participant_id, websocket)
    try:
        for other_id in await get_room_participant_ids(room_id):
            if other_id == participant_id:
                continue
            state = await get_participant_state(room_id, other_id)
            await websocket.send_json(
                {
                    "type": "participant_joined",
                    "participant_id": other_id,
                    "display_name": state.get("display_name") or "Participant",
                    "subtitle_lang": state.get("subtitle_lang") or "english",
                }
            )
        await manager.broadcast_to_room(
            room_id, {"type": "participant_joined", "participant_id": participant_id}, exclude_id=participant_id
        )
        while True:
            message = await websocket.receive()

            if message.get("bytes") is not None:
                from app.pipeline.realtime.audio_processor import process_chunk

                audio_bytes = message["bytes"]
                asyncio.create_task(process_chunk(audio_bytes, participant_id=participant_id, room_id=room_id))
                continue

            text_payload = message.get("text")
            if not text_payload:
                continue
            try:
                payload = json.loads(text_payload)
            except json.JSONDecodeError:
                continue

            msg_type = payload.get("type")
            if msg_type == "join":
                display_name = str(payload.get("display_name") or "Participant")
                subtitle_lang = str(payload.get("subtitle_lang") or "english").lower()
                await manager.broadcast_to_room(
                    room_id,
                    {
                        "type": "participant_joined",
                        "participant_id": participant_id,
                        "display_name": display_name,
                        "subtitle_lang": subtitle_lang,
                    },
                    exclude_id=participant_id,
                )
            elif msg_type == "lang_change":
                subtitle_lang = str(payload.get("subtitle_lang") or "english").lower()
                await update_participant_lang(room_id, participant_id, subtitle_lang)
            elif msg_type == "mute":
                await update_participant_muted(room_id, participant_id, bool(payload.get("muted")))
            elif msg_type == "signal":
                target_id = str(payload.get("target_id") or "")
                if target_id:
                    await manager.send_to_participant(
                        room_id,
                        target_id,
                        {
                            "type": "signal",
                            "from_id": participant_id,
                            "signal": payload.get("signal"),
                        },
                    )
            elif msg_type == "ping":
                await websocket.send_json({"type": "pong", "ts": int(datetime.now(timezone.utc).timestamp() * 1000)})
    except WebSocketDisconnect:
        pass
    finally:
        await manager.disconnect(room_id, participant_id)
        await remove_participant(room_id, participant_id)
        await manager.broadcast_to_room(room_id, {"type": "participant_left", "participant_id": participant_id})
        try:
            pid = uuid.UUID(participant_id)
            async for db in get_db():
                result = await db.execute(select(CallParticipant).where(CallParticipant.id == pid))
                p = result.scalar_one_or_none()
                if p:
                    p.left_at = datetime.now(timezone.utc)
                    await db.commit()
                break
        except Exception:
            pass
