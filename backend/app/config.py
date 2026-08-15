from functools import lru_cache
from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    app_name: str = "LinguaVid API"
    api_prefix: str = "/api/v1"

    database_url: str = Field(alias="DATABASE_URL")
    redis_url: str = Field(alias="REDIS_URL")

    jwt_secret: str = Field(alias="JWT_SECRET")
    jwt_expire_minutes: int = Field(default=10080, alias="JWT_EXPIRE_MINUTES")

    ollama_url: str = Field(alias="OLLAMA_URL")
    ollama_translation_model: str = Field(default="mistral:latest", alias="OLLAMA_TRANSLATION_MODEL")
    ollama_vision_model: str = Field(default="llava:latest", alias="OLLAMA_VISION_MODEL")

    whisper_model: str = Field(default="base", alias="WHISPER_MODEL")
    whisper_device: str = Field(default="cpu", alias="WHISPER_DEVICE")
    whisper_compute_type: str = Field(default="int8", alias="WHISPER_COMPUTE_TYPE")

    tts_model: str = Field(default="tts_models/multilingual/multi-dataset/xtts_v2", alias="TTS_MODEL")
    tamil_tts_model: str = Field(default="facebook/mms-tts-tam", alias="TAMIL_TTS_MODEL")
    # Google Translate TTS is much faster than local XTTS on CPU Macs.
    tts_prefer_google: bool = Field(default=True, alias="TTS_PREFER_GOOGLE")
    tts_concurrency: int = Field(default=8, alias="TTS_CONCURRENCY")

    storage_provider: str = Field(default="minio", alias="STORAGE_PROVIDER")
    minio_endpoint: str = Field(alias="MINIO_ENDPOINT")
    minio_access_key: str = Field(alias="MINIO_ACCESS_KEY")
    minio_secret_key: str = Field(alias="MINIO_SECRET_KEY")
    minio_bucket: str = Field(alias="MINIO_BUCKET")

    max_upload_size_mb: int = Field(default=2048, alias="MAX_UPLOAD_SIZE_MB")
    temp_dir: str = Field(default="/tmp/linguavid", alias="TEMP_DIR")
    stun_server: str = Field(default="stun:stun.l.google.com:19302", alias="STUN_SERVER")
    whisper_beam_size: int = Field(default=1, alias="WHISPER_BEAM_SIZE")
    vad_aggressiveness: int = Field(default=2, alias="VAD_AGGRESSIVENESS")
    audio_chunk_seconds: int = Field(default=2, alias="AUDIO_CHUNK_SECONDS")
    subtitle_cache_ttl: int = Field(default=86400, alias="SUBTITLE_CACHE_TTL")
    call_room_ttl_seconds: int = Field(default=7200, alias="CALL_ROOM_TTL_SECONDS")
    max_participants_per_room: int = Field(default=12, alias="MAX_PARTICIPANTS_PER_ROOM")
    ollama_subtitle_timeout: int = Field(default=8, alias="OLLAMA_SUBTITLE_TIMEOUT")


@lru_cache
def get_settings() -> Settings:
    return Settings()
