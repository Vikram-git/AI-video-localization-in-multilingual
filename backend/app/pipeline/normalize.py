from pathlib import Path

from app.utils.ffmpeg import run_ffmpeg

SUPPORTED_EXTENSIONS = {"mp4", "mkv", "mov", "avi", "webm", "flv", "wmv", "m4v", "ts", "3gp"}


def normalize_video(input_path: str, output_path: str) -> str:
    suffix = Path(input_path).suffix.lower().removeprefix(".")
    if suffix and suffix not in SUPPORTED_EXTENSIONS:
        raise ValueError(f"Unsupported input extension: {suffix}")

    # Cap at 1280px + ultrafast encode — enough for dubbing demos, much quicker than 1080p.
    common_args = [
        "-i",
        input_path,
        "-vf",
        "scale='min(1280,iw)':-2:force_original_aspect_ratio=decrease",
        "-c:a",
        "aac",
        "-b:a",
        "128k",
        "-movflags",
        "+faststart",
        output_path,
    ]
    try:
        run_ffmpeg(
            [
                "-hwaccel",
                "videotoolbox",
                *common_args[:-3],
                "-c:v",
                "h264_videotoolbox",
                "-b:v",
                "2M",
                *common_args[-3:],
            ]
        )
    except RuntimeError:
        # Fallback for Macs/environments where VideoToolbox path fails for specific inputs.
        run_ffmpeg([*common_args[:-3], "-c:v", "libx264", "-preset", "ultrafast", "-crf", "28", *common_args[-3:]])
    return output_path
