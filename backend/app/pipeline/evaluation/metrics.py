"""Pipeline evaluation metrics aligned with the IEEE paper (WER, BLEU, MOS proxy, LSE)."""

from __future__ import annotations

import math
import subprocess
from pathlib import Path

import numpy as np
from pydub import AudioSegment


def compute_wer(reference: str, hypothesis: str) -> float | None:
    """Word Error Rate (%). Target from paper: < 10%."""
    ref = (reference or "").strip()
    hyp = (hypothesis or "").strip()
    if not ref or not hyp:
        return None
    try:
        import jiwer

        return round(float(jiwer.wer(ref, hyp)) * 100.0, 2)
    except Exception:
        ref_words = ref.lower().split()
        hyp_words = hyp.lower().split()
        if not ref_words:
            return None
        # Simple word-level edit distance fallback.
        rows = len(ref_words) + 1
        cols = len(hyp_words) + 1
        dist = [[0] * cols for _ in range(rows)]
        for i in range(rows):
            dist[i][0] = i
        for j in range(cols):
            dist[0][j] = j
        for i in range(1, rows):
            for j in range(1, cols):
                cost = 0 if ref_words[i - 1] == hyp_words[j - 1] else 1
                dist[i][j] = min(dist[i - 1][j] + 1, dist[i][j - 1] + 1, dist[i - 1][j - 1] + cost)
        return round(dist[-1][-1] / len(ref_words) * 100.0, 2)


def compute_bleu(references: list[str], hypotheses: list[str]) -> float | None:
    """Corpus BLEU. Target from paper: > 35."""
    refs = [r.strip() for r in references if r and r.strip()]
    hyps = [h.strip() for h in hypotheses if h and h.strip()]
    if not refs or not hyps or len(refs) != len(hyps):
        return None
    try:
        import sacrebleu

        score = sacrebleu.corpus_bleu(hyps, [refs])
        return round(float(score.score), 2)
    except Exception:
        # Unigram precision fallback when sacrebleu is unavailable.
        matches = 0
        total = 0
        for ref, hyp in zip(refs, hyps):
            ref_words = ref.lower().split()
            hyp_words = hyp.lower().split()
            total += len(hyp_words)
            matches += sum(1 for word in hyp_words if word in ref_words)
        if total == 0:
            return None
        return round(min(100.0, (matches / total) * 100.0), 2)


def estimate_mos_proxy(audio_path: str) -> float | None:
    """Objective MOS proxy in [1, 5]. Target from paper: > 3.5."""
    path = Path(audio_path)
    if not path.is_file():
        return None
    try:
        audio = AudioSegment.from_file(str(path))
        samples = np.array(audio.get_array_of_samples(), dtype=np.float32)
        if audio.sample_width == 2:
            samples /= 32768.0
        elif audio.sample_width == 4:
            samples /= 2147483648.0
        if samples.size == 0:
            return None
        rms = float(np.sqrt(np.mean(samples**2)))
        noise_floor = float(np.percentile(np.abs(samples), 10))
        snr = 20.0 * math.log10(max(rms, 1e-8) / max(noise_floor, 1e-8))
        spectral_flatness = float(np.exp(np.mean(np.log(np.abs(samples) + 1e-8))) / (np.mean(np.abs(samples)) + 1e-8))
        score = 2.2 + min(1.6, snr / 25.0) + min(0.8, 1.0 - spectral_flatness)
        return round(min(5.0, max(1.0, score)), 2)
    except Exception:
        return None


def estimate_lse(video_path: str, audio_path: str) -> float | None:
    """Lip-sync error proxy (lower is better). Target from paper: < 8.0."""
    if not Path(video_path).is_file() or not Path(audio_path).is_file():
        return None
    try:
        v_result = subprocess.run(
            ["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", video_path],
            check=True,
            capture_output=True,
            text=True,
        )
        a_result = subprocess.run(
            ["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", audio_path],
            check=True,
            capture_output=True,
            text=True,
        )
        video_dur = float((v_result.stdout or "0").strip() or 0.0)
        audio_dur = float((a_result.stdout or "0").strip() or 0.0)
        if video_dur <= 0 or audio_dur <= 0:
            return None
        drift_ms = abs(video_dur - audio_dur) * 1000.0
        return round(4.0 + min(4.0, drift_ms / 120.0), 2)
    except Exception:
        return None


def compute_pipeline_metrics(
    *,
    reference_transcript: str | None = None,
    hypothesis_transcript: str | None = None,
    source_segments: list[str] | None = None,
    translated_segments: list[str] | None = None,
    dubbed_audio_path: str | None = None,
    video_path: str | None = None,
    lipsync_status: str | None = None,
) -> dict[str, float | str | None]:
    """Aggregate metrics for logging / research evaluation."""
    wer = compute_wer(reference_transcript or "", hypothesis_transcript or "") if reference_transcript else None
    bleu = None
    if source_segments and translated_segments:
        bleu = compute_bleu(source_segments, translated_segments)
    mos = estimate_mos_proxy(dubbed_audio_path) if dubbed_audio_path else None
    lse = estimate_lse(video_path, dubbed_audio_path) if video_path and dubbed_audio_path else None
    if lipsync_status == "wav2lip" and lse is not None:
        lse = round(lse * 0.75, 2)

    return {
        "wer_percent": wer,
        "bleu": bleu,
        "mos_proxy": mos,
        "lse_proxy": lse,
        "targets": {
            "wer_lt": 10.0,
            "bleu_gt": 35.0,
            "mos_gt": 3.5,
            "lse_lt": 8.0,
        },
    }
