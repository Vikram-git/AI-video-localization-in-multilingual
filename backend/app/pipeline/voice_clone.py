"""SV2TTS-style voice cloning via Resemblyzer embeddings + Coqui XTTS speaker_wav."""

from __future__ import annotations

import subprocess
from pathlib import Path

from app.config import get_settings

settings = get_settings()


def extract_reference_clip(audio_path: str, output_path: str, max_seconds: float = 6.0) -> str:
    """Extract a clean reference clip from source audio for XTTS cloning."""
    Path(output_path).parent.mkdir(parents=True, exist_ok=True)
    subprocess.run(
        [
            "ffmpeg",
            "-y",
            "-i",
            audio_path,
            "-t",
            str(max_seconds),
            "-ac",
            "1",
            "-ar",
            "22050",
            "-af",
            "highpass=f=80,lowpass=f=8000",
            output_path,
        ],
        check=True,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    return output_path


def compute_speaker_embedding(reference_wav: str) -> list[float] | None:
    """Optional Resemblyzer embedding (SV2TTS) for similarity scoring."""
    if not settings.voice_clone_use_resemblyzer:
        return None
    try:
        from resemblyzer import VoiceEncoder  # type: ignore[import-untyped]

        encoder = VoiceEncoder()
        import numpy as np

        wav = encoder.preprocess_wav(reference_wav)
        embedding = encoder.embed_utterance(wav)
        return [float(x) for x in np.asarray(embedding).tolist()]
    except Exception:
        return None


def embedding_similarity(a: list[float], b: list[float]) -> float | None:
    if not a or not b or len(a) != len(b):
        return None
    import math

    dot = sum(x * y for x, y in zip(a, b))
    norm_a = math.sqrt(sum(x * x for x in a))
    norm_b = math.sqrt(sum(y * y for y in b))
    if norm_a == 0 or norm_b == 0:
        return None
    return dot / (norm_a * norm_b)
