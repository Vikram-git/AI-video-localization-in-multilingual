from pathlib import Path

from app.config import get_settings
from app.utils.ffmpeg import run_ffmpeg

SUPPORTED_EXTENSIONS = {"mp4", "mkv", "mov", "avi", "webm", "flv", "wmv", "m4v", "ts", "3gp"}
settings = get_settings()


def normalize_video(input_path: str, output_path: str) -> str:
    suffix = Path(input_path).suffix.lower().removeprefix(".")
    if suffix and suffix not in SUPPORTED_EXTENSIONS:
        raise ValueError(f"Unsupported input extension: {suffix}")

    scale = "scale='min(1920,iw)':-2:force_original_aspect_ratio=decrease"
    tail = ["-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", output_path]

    if settings.encode_prefer_videotoolbox:
        try:
            run_ffmpeg(
                [
                    "-hwaccel",
                    "videotoolbox",
                    "-i",
                    input_path,
                    "-vf",
                    scale,
                    "-c:v",
                    "h264_videotoolbox",
                    "-b:v",
                    "2M",
                    *tail,
                ]
            )
            return output_path
        except RuntimeError:
            pass

    try:
        run_ffmpeg(["-i", input_path, "-vf", scale, "-c:v", "libx264", "-preset", "medium", "-crf", "20", *tail])
    except RuntimeError:
        run_ffmpeg(["-i", input_path, "-vf", scale, "-c:v", "libx264", "-preset", "ultrafast", "-crf", "28", *tail])
    return output_path
