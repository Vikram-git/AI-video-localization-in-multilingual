import uuid
from datetime import datetime

from pydantic import BaseModel

from app.models.call import CallRoomStatus


class CallRoomCreateResponse(BaseModel):
    room_id: uuid.UUID
    room_code: str
    join_path: str


class CallRoomPreview(BaseModel):
    room_code: str
    status: CallRoomStatus
    join_path: str


class CallJoinRequest(BaseModel):
    display_name: str
    subtitle_lang: str = "english"


class CallJoinResponse(BaseModel):
    participant_id: uuid.UUID
    token: str
    room_id: uuid.UUID
    room_code: str


class CallParticipantRead(BaseModel):
    id: uuid.UUID
    display_name: str
    subtitle_lang: str
    joined_at: datetime
    left_at: datetime | None = None

    model_config = {"from_attributes": True}


class CallRoomRead(BaseModel):
    id: uuid.UUID
    room_code: str
    host_user_id: uuid.UUID | None = None
    status: CallRoomStatus
    created_at: datetime
    ended_at: datetime | None = None
    participants: list[CallParticipantRead]

    model_config = {"from_attributes": True}


class CallTranscriptRead(BaseModel):
    id: uuid.UUID
    room_id: uuid.UUID
    speaker_id: uuid.UUID | None = None
    original_text: str
    translated_text: str
    target_lang: str
    timestamp_ms: int
    created_at: datetime

    model_config = {"from_attributes": True}
