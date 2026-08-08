from pathlib import Path
import tempfile

from faster_whisper import WhisperModel
from pydub import AudioSegment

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


def _transcribe_chunk(chunk_path: str, offset_seconds: float) -> list[dict]:
    # Skip tiny clips that frequently trigger unstable language detection.
    chunk_audio = AudioSegment.from_file(chunk_path)
    if len(chunk_audio) < 250:
        return []

    # Keep decoding lightweight for local/dev responsiveness.
    try:
        segments, _ = get_whisper_model().transcribe(chunk_path, beam_size=1, vad_filter=True, language=None)
    except ValueError as exc:
        # faster-whisper can raise "max() arg is an empty sequence" on near-silent chunks.
        # Fall back to non-VAD decode with a default language to avoid job crashes.
        if "empty sequence" not in str(exc):
            raise
        segments, _ = get_whisper_model().transcribe(chunk_path, beam_size=1, vad_filter=False, language="en")
    return [
        {
            "start": seg.start + offset_seconds,
            "end": seg.end + offset_seconds,
            "text": seg.text.strip(),
            "confidence": getattr(seg, "avg_logprob", 0.0),
        }
        for seg in segments
        if seg.text and seg.text.strip()
    ]


def transcribe_parallel(audio_path: str, chunk_ms: int = 30_000) -> list[dict]:
    audio = AudioSegment.from_file(audio_path)
    chunks: list[tuple[str, float]] = []
    with tempfile.TemporaryDirectory(prefix="linguavid-chunks-") as tmpdir:
        for i, start in enumerate(range(0, len(audio), chunk_ms)):
            chunk = audio[start : start + chunk_ms]
            chunk_path = str(Path(tmpdir) / f"chunk-{i}.wav")
            chunk.export(chunk_path, format="wav")
            chunks.append((chunk_path, start / 1000))

        merged: list[dict] = []
        # Sequential processing is slower than aggressive fan-out but far more stable on local Macs.
        for path, offset in chunks:
            merged.extend(_transcribe_chunk(path, offset))

    merged.sort(key=lambda item: item["start"])
    return merged
