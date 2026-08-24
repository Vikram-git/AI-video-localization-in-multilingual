import time
import uuid
from pathlib import Path

from faster_whisper import WhisperModel

from app.config import get_settings
from app.pipeline.realtime import broadcaster, translator, vad
from app.services.call_service import get_participant_state, redis_client

settings = get_settings()
_model: WhisperModel | None = None


def _whisper() -> WhisperModel:
    global _model
    if _model is None:
        _model = WhisperModel(
            settings.whisper_model,
            device=settings.whisper_device,
            compute_type=settings.whisper_compute_type,
        )
    return _model


async def process_chunk(audio_bytes: bytes, participant_id: str, room_id: str) -> None:
    if not vad.is_speech(audio_bytes):
        return

    state = await get_participant_state(room_id, participant_id)
    if not state:
        return
    display_name = state.get("display_name", "Speaker")
    muted = state.get("muted") == "1"
    if muted:
        return

    chunk_dir = Path(settings.temp_dir) / "chunks"
    chunk_dir.mkdir(parents=True, exist_ok=True)
    ts = int(time.time() * 1000)
    wav_path = chunk_dir / f"{room_id}_{participant_id}_{ts}.wav"
    wav_path.write_bytes(audio_bytes)

    source_lang = await redis_client.get(f"call:{room_id}:speaker_lang:{participant_id}")

    try:
        segments, info = _whisper().transcribe(
            str(wav_path),
            beam_size=settings.whisper_beam_size,
            language=source_lang or None,
            vad_filter=True,
            vad_parameters={"min_silence_duration_ms": 300},
        )
        if not source_lang and info and getattr(info, "language", None):
            source_lang = str(info.language).lower()
            await redis_client.setex(f"call:{room_id}:speaker_lang:{participant_id}", 7200, source_lang)

        seg_list = list(segments)
        text = " ".join((seg.text or "").strip() for seg in seg_list).strip()
        if not text:
            return

        confidence = 0.0
        if seg_list:
            probs = [float(getattr(seg, "avg_logprob", -1.0)) for seg in seg_list]
            # avg_logprob closer to 0 indicates better confidence.
            confidence = max(0.0, min(1.0, 1 + (sum(probs) / len(probs))))
        if confidence < 0.2:
            return

        translations = await translator.translate_for_room(text, source_lang or "unknown", room_id, participant_id)
        await broadcaster.send_subtitle(
            room_id=room_id,
            speaker_id=participant_id,
            display_name=display_name,
            original_text=text,
            translations=translations,
            source_lang=source_lang or "unknown",
            timestamp_ms=ts,
            confidence=confidence,
        )
    finally:
        try:
            wav_path.unlink(missing_ok=True)
        except Exception:
            pass
