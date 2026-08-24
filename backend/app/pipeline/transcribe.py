from __future__ import annotations

from faster_whisper import WhisperModel

from app.config import get_settings

settings = get_settings()
_whisper_model: WhisperModel | None = None
_SPEAKER_GAP_SECONDS = 1.6


def get_whisper_model() -> WhisperModel:
    global _whisper_model
    if _whisper_model is None:
        _whisper_model = WhisperModel(
            settings.whisper_model,
            device=settings.whisper_device,
            compute_type=settings.whisper_compute_type,
        )
    return _whisper_model


def _assign_speakers(segments: list[dict]) -> list[dict]:
    """Naive turn-taking: a long pause starts a new speaker id. True diarization can replace this."""
    speaker = 0
    previous_end = 0.0
    labeled: list[dict] = []
    for seg in segments:
        start = float(seg.get("start") or 0.0)
        if labeled and start - previous_end >= _SPEAKER_GAP_SECONDS:
            speaker += 1
        labeled.append({**seg, "speaker_id": f"spk{speaker}"})
        previous_end = float(seg.get("end") or start)
    return labeled


def _segments_from_whisper(segments_iter, offset_seconds: float = 0.0) -> list[dict]:
    rows: list[dict] = []
    for seg in segments_iter:
        text = (seg.text or "").strip()
        if not text:
            continue
        words = []
        for word in getattr(seg, "words", None) or []:
            token = (getattr(word, "word", None) or "").strip()
            if not token:
                continue
            words.append(
                {
                    "word": token,
                    "start": float(getattr(word, "start", 0.0) or 0.0) + offset_seconds,
                    "end": float(getattr(word, "end", 0.0) or 0.0) + offset_seconds,
                }
            )
        rows.append(
            {
                "start": seg.start + offset_seconds,
                "end": seg.end + offset_seconds,
                "text": text,
                "confidence": getattr(seg, "avg_logprob", 0.0),
                "words": words,
            }
        )
    return _assign_speakers(rows)


def transcribe_parallel(audio_path: str, chunk_ms: int = 30_000) -> tuple[list[dict], str | None]:
    """Single-pass transcription with word timestamps and naive speaker turns."""
    del chunk_ms
    model = get_whisper_model()
    word_ts = bool(settings.whisper_word_timestamps)
    try:
        segments_iter, info = model.transcribe(
            audio_path,
            beam_size=max(1, int(settings.whisper_beam_size)),
            vad_filter=True,
            language=None,
            condition_on_previous_text=False,
            word_timestamps=word_ts,
        )
        language = getattr(info, "language", None)
        return _segments_from_whisper(segments_iter), language
    except ValueError as exc:
        if "empty sequence" not in str(exc):
            raise
        segments_iter, info = model.transcribe(
            audio_path,
            beam_size=1,
            vad_filter=False,
            language="en",
            condition_on_previous_text=False,
            word_timestamps=word_ts,
        )
        language = getattr(info, "language", None)
        return _segments_from_whisper(segments_iter), language
