"""Speaker gender detection for TTS voice selection (CNN + pitch fallback)."""

from __future__ import annotations

import threading
from pathlib import Path

import numpy as np
import torch
import torch.nn as nn
import torchaudio

from app.config import get_settings

settings = get_settings()

_model: nn.Module | None = None
_model_lock = threading.Lock()


class GenderCNN(nn.Module):
    """Mel-spectrogram CNN classifier (male / female)."""

    def __init__(self) -> None:
        super().__init__()
        self.features = nn.Sequential(
            nn.Conv2d(1, 16, kernel_size=3, padding=1),
            nn.ReLU(inplace=True),
            nn.MaxPool2d(2),
            nn.Conv2d(16, 32, kernel_size=3, padding=1),
            nn.ReLU(inplace=True),
            nn.MaxPool2d(2),
            nn.Conv2d(32, 64, kernel_size=3, padding=1),
            nn.ReLU(inplace=True),
            nn.AdaptiveAvgPool2d((4, 4)),
        )
        self.head = nn.Sequential(
            nn.Flatten(),
            nn.Linear(64 * 4 * 4, 128),
            nn.ReLU(inplace=True),
            nn.Linear(128, 2),
        )

    def forward(self, x: torch.Tensor) -> torch.Tensor:
        return self.head(self.features(x))


def _load_waveform(audio_path: str, sample_rate: int = 16_000, max_seconds: float = 12.0) -> torch.Tensor:
    waveform, sr = torchaudio.load(audio_path)
    if waveform.shape[0] > 1:
        waveform = waveform.mean(dim=0, keepdim=True)
    if sr != sample_rate:
        waveform = torchaudio.functional.resample(waveform, sr, sample_rate)
    max_samples = int(sample_rate * max_seconds)
    if waveform.shape[1] > max_samples:
        waveform = waveform[:, :max_samples]
    return waveform


def _mel_tensor(waveform: torch.Tensor, sample_rate: int = 16_000) -> torch.Tensor:
    mel = torchaudio.transforms.MelSpectrogram(
        sample_rate=sample_rate,
        n_fft=1024,
        hop_length=256,
        n_mels=128,
    )(waveform)
    mel = torch.log1p(mel)
    mel = (mel - mel.mean()) / (mel.std() + 1e-6)
    return mel.unsqueeze(0)


def _load_cnn_weights() -> GenderCNN | None:
    global _model
    with _model_lock:
        if _model is not None:
            return _model
        path = (settings.gender_model_path or "").strip()
        if not path or not Path(path).is_file():
            return None
        model = GenderCNN()
        state = torch.load(path, map_location="cpu", weights_only=True)
        model.load_state_dict(state)
        model.eval()
        _model = model
        return _model


def _pitch_heuristic(waveform: torch.Tensor, sample_rate: int = 16_000) -> dict[str, str | float]:
    """Fallback when CNN weights are unavailable (~85–90% on clean speech)."""
    samples = waveform.squeeze().numpy()
    if samples.size == 0:
        return {"label": "unknown", "confidence": 0.0, "method": "heuristic"}

    frame = max(512, sample_rate // 32)
    hop = frame // 2
    pitches: list[float] = []
    for start in range(0, len(samples) - frame, hop):
        chunk = samples[start : start + frame]
        spectrum = np.abs(np.fft.rfft(chunk * np.hanning(frame)))
        freqs = np.fft.rfftfreq(frame, d=1.0 / sample_rate)
        band = (freqs >= 75) & (freqs <= 300)
        if not band.any():
            continue
        idx = int(np.argmax(spectrum[band]))
        pitch = float(freqs[band][idx])
        if pitch > 0:
            pitches.append(pitch)

    if not pitches:
        return {"label": "unknown", "confidence": 0.0, "method": "heuristic"}

    median_f0 = float(np.median(pitches))
    if median_f0 >= 165:
        label = "female"
        confidence = min(0.95, 0.55 + (median_f0 - 165) / 200)
    else:
        label = "male"
        confidence = min(0.95, 0.55 + (165 - median_f0) / 200)
    return {"label": label, "confidence": round(confidence, 4), "method": "heuristic"}


def detect_gender(audio_path: str) -> dict[str, str | float]:
    """Detect speaker gender from extracted audio.

    Uses a trained CNN when ``GENDER_MODEL_PATH`` is set; otherwise falls back to pitch heuristics.
    """
    waveform = _load_waveform(audio_path)
    model = _load_cnn_weights()
    if model is None:
        return _pitch_heuristic(waveform)

    mel = _mel_tensor(waveform)
    with torch.no_grad():
        logits = model(mel)
        probs = torch.softmax(logits, dim=1).squeeze().tolist()
    female_prob, male_prob = float(probs[0]), float(probs[1])
    if female_prob >= male_prob:
        return {"label": "female", "confidence": round(female_prob, 4), "method": "cnn"}
    return {"label": "male", "confidence": round(male_prob, 4), "method": "cnn"}


def resolve_voice_gender(requested: str | None, detected: dict[str, str | float]) -> str:
    """Honor explicit user choice unless set to auto."""
    choice = (requested or "auto").strip().lower()
    if choice in {"male", "female"}:
        return choice
    label = str(detected.get("label") or "unknown")
    return label if label in {"male", "female"} else "male"
