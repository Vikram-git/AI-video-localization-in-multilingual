from functools import lru_cache

from pydantic import Field, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    app_name: str = "Voice Versa API"
    api_prefix: str = "/api/v1"
    environment: str = Field(default="development", alias="ENVIRONMENT")
    demo_mode: bool | None = Field(default=None, alias="DEMO_MODE")

    database_url: str = Field(alias="DATABASE_URL")
    redis_url: str = Field(alias="REDIS_URL")

    jwt_secret: str = Field(alias="JWT_SECRET")
    jwt_expire_minutes: int = Field(default=30, alias="JWT_EXPIRE_MINUTES")
    jwt_refresh_expire_days: int = Field(default=14, alias="JWT_REFRESH_EXPIRE_DAYS")

    ollama_url: str = Field(default="http://127.0.0.1:11434", alias="OLLAMA_URL")
    ollama_translation_model: str = Field(default="mistral:latest", alias="OLLAMA_TRANSLATION_MODEL")
    ollama_vision_model: str = Field(default="llava:latest", alias="OLLAMA_VISION_MODEL")

    whisper_model: str = Field(default="large-v2", alias="WHISPER_MODEL")
    whisper_device: str = Field(default="cpu", alias="WHISPER_DEVICE")
    whisper_compute_type: str = Field(default="int8", alias="WHISPER_COMPUTE_TYPE")
    whisper_word_timestamps: bool = Field(default=True, alias="WHISPER_WORD_TIMESTAMPS")

    tts_model: str = Field(default="tts_models/multilingual/multi-dataset/xtts_v2", alias="TTS_MODEL")
    tamil_tts_model: str = Field(default="facebook/mms-tts-tam", alias="TAMIL_TTS_MODEL")
    tts_prefer_google: bool = Field(default=True, alias="TTS_PREFER_GOOGLE")
    offline_pipeline: bool = Field(default=False, alias="OFFLINE_PIPELINE")
    translation_provider: str = Field(default="auto", alias="TRANSLATION_PROVIDER")
    gender_model_path: str = Field(default="", alias="GENDER_MODEL_PATH")
    voice_clone_use_resemblyzer: bool = Field(default=True, alias="VOICE_CLONE_USE_RESEMBLYZER")
    collect_pipeline_metrics: bool = Field(default=True, alias="COLLECT_PIPELINE_METRICS")
    tts_concurrency: int = Field(default=8, alias="TTS_CONCURRENCY")
    elevenlabs_api_key: str = Field(default="", alias="ELEVENLABS_API_KEY")
    elevenlabs_voice_id: str = Field(default="", alias="ELEVENLABS_VOICE_ID")

    deepl_api_key: str = Field(default="", alias="DEEPL_API_KEY")
    google_translate_api_key: str = Field(default="", alias="GOOGLE_TRANSLATE_API_KEY")
    openai_api_key: str = Field(default="", alias="OPENAI_API_KEY")
    openai_translation_model: str = Field(default="gpt-4o-mini", alias="OPENAI_TRANSLATION_MODEL")
    allow_unlicensed_translate: bool | None = Field(default=None, alias="ALLOW_UNLICENSED_TRANSLATE")

    google_oauth_client_id: str = Field(default="", alias="GOOGLE_OAUTH_CLIENT_ID")
    google_oauth_client_secret: str = Field(default="", alias="GOOGLE_OAUTH_CLIENT_SECRET")

    storage_provider: str = Field(default="minio", alias="STORAGE_PROVIDER")
    minio_endpoint: str = Field(default="127.0.0.1:9000", alias="MINIO_ENDPOINT")
    minio_access_key: str = Field(default="minioadmin", alias="MINIO_ACCESS_KEY")
    minio_secret_key: str = Field(default="minioadmin", alias="MINIO_SECRET_KEY")
    minio_bucket: str = Field(default="linguavid", alias="MINIO_BUCKET")
    signed_url_ttl_seconds: int = Field(default=3600, alias="SIGNED_URL_TTL_SECONDS")
    public_object_reads: bool | None = Field(default=None, alias="PUBLIC_OBJECT_READS")

    max_upload_size_mb: int = Field(default=2048, alias="MAX_UPLOAD_SIZE_MB")
    temp_dir: str = Field(default="/tmp/linguavid", alias="TEMP_DIR")
    stun_server: str = Field(default="stun:stun.l.google.com:19302", alias="STUN_SERVER")
    turn_server: str = Field(default="", alias="TURN_SERVER")
    turn_username: str = Field(default="", alias="TURN_USERNAME")
    turn_credential: str = Field(default="", alias="TURN_CREDENTIAL")
    whisper_beam_size: int = Field(default=1, alias="WHISPER_BEAM_SIZE")
    vad_aggressiveness: int = Field(default=2, alias="VAD_AGGRESSIVENESS")
    audio_chunk_seconds: int = Field(default=2, alias="AUDIO_CHUNK_SECONDS")
    subtitle_cache_ttl: int = Field(default=86400, alias="SUBTITLE_CACHE_TTL")
    call_room_ttl_seconds: int = Field(default=7200, alias="CALL_ROOM_TTL_SECONDS")
    max_participants_per_room: int = Field(default=12, alias="MAX_PARTICIPANTS_PER_ROOM")
    ollama_subtitle_timeout: int = Field(default=8, alias="OLLAMA_SUBTITLE_TIMEOUT")

    cors_origins: str = Field(default="", alias="CORS_ORIGINS")
    encode_prefer_videotoolbox: bool = Field(default=False, alias="ENCODE_PREFER_VIDEOTOOLBOX")
    wav2lip_checkpoint: str = Field(default="", alias="WAV2LIP_CHECKPOINT")
    rate_limit_per_minute: int = Field(default=120, alias="RATE_LIMIT_PER_MINUTE")
    default_plan: str = Field(default="free", alias="DEFAULT_PLAN")
    retention_days: int = Field(default=30, alias="RETENTION_DAYS")

    @field_validator("database_url", mode="before")
    @classmethod
    def _async_postgres_url(cls, value: object) -> object:
        if isinstance(value, str) and value.startswith("postgresql://"):
            return "postgresql+asyncpg://" + value.removeprefix("postgresql://")
        return value

    @property
    def is_production(self) -> bool:
        return self.environment.strip().lower() in {"production", "prod"}

    @property
    def demo_enabled(self) -> bool:
        if self.demo_mode is not None:
            return self.demo_mode
        return not self.is_production

    @property
    def unlicensed_translate_allowed(self) -> bool:
        if self.allow_unlicensed_translate is not None:
            return self.allow_unlicensed_translate
        return not self.is_production

    @property
    def allow_public_object_reads(self) -> bool:
        if self.public_object_reads is not None:
            return self.public_object_reads
        return not self.is_production

    @property
    def effective_translation_provider(self) -> str:
        provider = (self.translation_provider or "auto").strip().lower()
        if self.offline_pipeline and provider == "auto":
            return "opus_mt"
        return provider

    @property
    def effective_tts_prefer_google(self) -> bool:
        if self.offline_pipeline:
            return False
        return self.tts_prefer_google

    def extra_cors_origins(self) -> list[str]:
        return [item.strip() for item in self.cors_origins.split(",") if item.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()
