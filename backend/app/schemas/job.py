import uuid
from datetime import datetime
from typing import Any

from pydantic import BaseModel, Field

from app.models.job import JobStatus


class JobOptions(BaseModel):
    subtitle_burn: bool = True
    lip_sync: bool = False
    subtitle_format: str = "srt"
    voice_dubbing: bool = True


class JobCreate(BaseModel):
    source_filename: str
    target_language: str
    input_url: str
    options: JobOptions = Field(default_factory=JobOptions)


class JobRead(BaseModel):
    id: uuid.UUID
    status: JobStatus
    source_filename: str
    source_language: str | None = None
    target_language: str
    duration_seconds: float | None = None
    options: dict[str, Any]
    progress: int
    current_stage: str | None = None
    input_url: str | None = None
    output_url: str | None = None
    srt_url: str | None = None
    vtt_url: str | None = None
    error_message: str | None = None
    processing_time_seconds: float | None = None
    created_at: datetime
    completed_at: datetime | None = None

    model_config = {"from_attributes": True}


class JobListResponse(BaseModel):
    items: list[JobRead]
    page: int
    page_size: int
    total: int
