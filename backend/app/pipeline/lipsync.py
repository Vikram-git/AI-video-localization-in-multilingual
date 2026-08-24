from __future__ import annotations

import shutil
import subprocess
from pathlib import Path

from app.config import get_settings
from app.utils.ffmpeg import run_ffmpeg

settings = get_settings()


def _probe_duration(path: str) -> float:
    try:
        result = subprocess.run(
            ["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", path],
            check=True,
            capture_output=True,
            text=True,
        )
        return float((result.stdout or "0").strip() or 0.0)
    except (subprocess.CalledProcessError, ValueError):
        return 0.0


def apply_lipsync(video_path: str, audio_path: str, output_path: str) -> dict[str, str]:
    """Align picture to the dubbed track.

    If WAV2LIP_CHECKPOINT is configured and the wav2lip CLI is present, run it.
    Otherwise rematch video timing to dubbed audio duration (setpts) so mouths and cuts stay closer.
    """
    checkpoint = (settings.wav2lip_checkpoint or "").strip()
    wav2lip = shutil.which("wav2lip")
    if checkpoint and wav2lip:
        try:
            subprocess.run(
                [wav2lip, "--checkpoint", checkpoint, "--face", video_path, "--audio", audio_path, "--outfile", output_path],
                check=True,
                capture_output=True,
                text=True,
            )
            return {"path": output_path, "status": "wav2lip"}
        except (subprocess.CalledProcessError, OSError):
            pass

    video_dur = _probe_duration(video_path)
    audio_dur = _probe_duration(audio_path)
    if video_dur <= 0 or audio_dur <= 0:
        shutil.copy2(video_path, output_path)
        return {"path": output_path, "status": "copy"}

    ratio = audio_dur / video_dur
    ratio = min(max(ratio, 0.85), 1.18)
    run_ffmpeg(
        [
            "-i",
            video_path,
            "-i",
            audio_path,
            "-filter_complex",
            f"[0:v]setpts=PTS*{ratio:.4f}[v]",
            "-map",
            "[v]",
            "-map",
            "1:a:0",
            "-c:v",
            "libx264",
            "-preset",
            "medium",
            "-crf",
            "20",
            "-c:a",
            "aac",
            "-shortest",
            "-movflags",
            "+faststart",
            output_path,
        ]
    )
    return {"path": output_path, "status": "time_remap"}
