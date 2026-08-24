import uuid
from datetime import datetime
from typing import Any

from pydantic import BaseModel, Field, HttpUrl

from app.models.job import JobStatus


class JobOptions(BaseModel):
    subtitle_burn: bool = True
    lip_sync: bool = False
    subtitle_format: str = "srt"
    voice_dubbing: bool = True
    keep_original_audio: bool = False
    loudness_normalize: bool = True
    voice_gender: str | None = None
    voice_clone: bool = False
    watermark: bool | None = None
    glossary_id: uuid.UUID | None = None


class JobCreate(BaseModel):
    source_filename: str
    target_language: str
    input_url: str
    target_languages: list[str] = Field(default_factory=list)
    parent_job_id: uuid.UUID | None = None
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
    original_audio_url: str | None = None
    translation_provider: str | None = None
    billed_seconds: float | None = None
    error_message: str | None = None
    processing_time_seconds: float | None = None
    created_at: datetime
    completed_at: datetime | None = None
    parent_job_id: uuid.UUID | None = None
    queue_wait_seconds: int | None = None

    model_config = {"from_attributes": True}


class JobListResponse(BaseModel):
    items: list[JobRead]
    page: int
    page_size: int
    total: int


class JobSegment(BaseModel):
    start: float
    end: float
    text: str = ""
    translated: str = ""
    speaker_id: str | None = None
    words: list[dict[str, Any]] = Field(default_factory=list)
    confidence: float | None = None


class JobSegmentsResponse(BaseModel):
    job_id: uuid.UUID
    segments: list[JobSegment]


class JobSegmentsUpdate(BaseModel):
    segments: list[JobSegment]


class GlossaryEntryWrite(BaseModel):
    source_term: str
    target_term: str
    do_not_translate: bool = False


class GlossaryCreate(BaseModel):
    name: str
    entries: list[GlossaryEntryWrite] = Field(default_factory=list)


class GlossaryEntryRead(BaseModel):
    id: uuid.UUID
    source_term: str
    target_term: str
    do_not_translate: bool

    model_config = {"from_attributes": True}


class GlossaryRead(BaseModel):
    id: uuid.UUID
    name: str
    entries: list[GlossaryEntryRead] = Field(default_factory=list)
    created_at: datetime

    model_config = {"from_attributes": True}


class WebhookCreate(BaseModel):
    url: HttpUrl
    events: list[str] = Field(default_factory=lambda: ["job.completed", "job.failed"])


class WebhookRead(BaseModel):
    id: uuid.UUID
    url: str
    events: list[str]
    active: bool
    secret: str | None = None
    created_at: datetime

    model_config = {"from_attributes": True}
