import contextlib
import wave

import numpy as np

from app.config import get_settings

settings = get_settings()

try:
    import webrtcvad  # type: ignore
except Exception:  # pragma: no cover - optional dependency runtime fallback
    webrtcvad = None


def _extract_pcm_frames(wav_bytes: bytes) -> tuple[bytes, int]:
    with contextlib.closing(wave.open(io_from_bytes(wav_bytes), "rb")) as wf:
        sample_rate = wf.getframerate()
        pcm = wf.readframes(wf.getnframes())
    return pcm, sample_rate


def io_from_bytes(raw: bytes):
    import io

    return io.BytesIO(raw)


def amplitude_check(wav_bytes: bytes, threshold: float = 0.01) -> bool:
    try:
        pcm, _ = _extract_pcm_frames(wav_bytes)
        if not pcm:
            return False
        samples = np.frombuffer(pcm, dtype=np.int16).astype(np.float32)
        rms = float(np.sqrt(np.mean(samples**2)) / 32768.0)
        return rms > threshold
    except Exception:
        return False


def is_speech(wav_bytes: bytes, sample_rate: int = 16000) -> bool:
    if webrtcvad is None:
        return amplitude_check(wav_bytes)

    try:
        pcm, wav_sr = _extract_pcm_frames(wav_bytes)
        sr = wav_sr or sample_rate
        if sr not in (8000, 16000, 32000, 48000):
            return amplitude_check(wav_bytes)

        vad = webrtcvad.Vad(max(0, min(settings.vad_aggressiveness, 3)))
        frame_ms = 20
        frame_size = int(sr * frame_ms / 1000) * 2
        if frame_size <= 0 or not pcm:
            return False
        frames = [pcm[i : i + frame_size] for i in range(0, len(pcm), frame_size)]
        valid = [f for f in frames if len(f) == frame_size]
        if not valid:
            return False
        speech_count = sum(1 for frame in valid if vad.is_speech(frame, sr))
        return (speech_count / len(valid)) > 0.3
    except Exception:
        return amplitude_check(wav_bytes)
