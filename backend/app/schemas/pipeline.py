from pydantic import BaseModel


class ProgressEvent(BaseModel):
    type: str = "progress"
    stage: str
    percent: int
    message: str


class CompletedEvent(BaseModel):
    type: str = "completed"
    output_url: str
    srt_url: str | None = None
    vtt_url: str | None = None
    processing_time: float


class ErrorEvent(BaseModel):
    type: str = "error"
    message: str
