from faster_whisper import WhisperModel

from app.config import get_settings

settings = get_settings()
_whisper_model: WhisperModel | None = None


def get_whisper_model() -> WhisperModel:
    global _whisper_model
    # Lazy init avoids creating model before Celery worker fork.
    if _whisper_model is None:
        _whisper_model = WhisperModel(
            settings.whisper_model,
            device=settings.whisper_device,
            compute_type=settings.whisper_compute_type,
        )
    return _whisper_model


def _segments_from_whisper(segments_iter, offset_seconds: float = 0.0) -> list[dict]:
    return [
        {
            "start": seg.start + offset_seconds,
            "end": seg.end + offset_seconds,
            "text": seg.text.strip(),
            "confidence": getattr(seg, "avg_logprob", 0.0),
        }
        for seg in segments_iter
        if seg.text and seg.text.strip()
    ]


def transcribe_parallel(audio_path: str, chunk_ms: int = 30_000) -> list[dict]:
    """Fast single-pass transcription (chunk_ms kept for API compatibility).

    Chunking used to re-detect language every 30s and dominated wall time on CPU.
    One pass with VAD + beam_size=1 is much faster for typical short/medium clips.
    """
    del chunk_ms  # unused; retained so callers don't break
    model = get_whisper_model()
    try:
        segments_iter, _info = model.transcribe(
            audio_path,
            beam_size=max(1, int(settings.whisper_beam_size)),
            vad_filter=True,
            language=None,
            condition_on_previous_text=False,
            word_timestamps=False,
        )
        return _segments_from_whisper(segments_iter)
    except ValueError as exc:
        # faster-whisper can raise "max() arg is an empty sequence" on near-silent audio.
        if "empty sequence" not in str(exc):
            raise
        segments_iter, _info = model.transcribe(
            audio_path,
            beam_size=1,
            vad_filter=False,
            language="en",
            condition_on_previous_text=False,
            word_timestamps=False,
        )
        return _segments_from_whisper(segments_iter)
