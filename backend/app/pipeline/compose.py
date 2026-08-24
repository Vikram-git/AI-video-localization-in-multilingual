from __future__ import annotations

from app.config import get_settings
from app.utils.ffmpeg import run_ffmpeg

settings = get_settings()


def _escape_subtitle_path(path: str) -> str:
    return (
        path.replace("\\", "\\\\")
        .replace(":", "\\:")
        .replace(",", "\\,")
        .replace("'", "\\'")
    )


def _video_filters(
    ass_subtitle: str,
    burn_subtitles: bool,
    watermark: bool,
) -> list[str]:
    filters: list[str] = []
    if burn_subtitles:
        filters.append(f"subtitles=filename='{_escape_subtitle_path(ass_subtitle)}'")
    if watermark:
        filters.append(
            "drawtext=text='Voice Versa':x=w-tw-24:y=h-th-20:fontsize=22:fontcolor=white@0.55:box=1:boxcolor=black@0.25:boxborderw=8"
        )
    return filters


def _run_libx264(base_args: list[str], vf: list[str], output_path: str, preset: str = "medium", crf: str = "20") -> None:
    args = list(base_args)
    if vf:
        args.extend(["-vf", ",".join(vf)])
    args.extend(["-c:v", "libx264", "-preset", preset, "-crf", crf, "-movflags", "+faststart", output_path])
    run_ffmpeg(args)


def compose_video(
    input_video: str,
    dubbed_audio: str,
    ass_subtitle: str,
    output_path: str,
    burn_subtitles: bool = True,
    keep_original_audio: bool = False,
    watermark: bool = False,
    loudness_normalize: bool = True,
) -> str:
    vf = _video_filters(ass_subtitle, burn_subtitles, watermark)
    audio_filter = ["-af", "loudnorm=I=-23:LRA=7:TP=-2"] if loudness_normalize else []
    base_args = ["-i", input_video, "-i", dubbed_audio, "-c:a", "aac", "-b:a", "192k", *audio_filter]

    if keep_original_audio:
        base_args.extend(
            [
                "-map",
                "0:v:0",
                "-map",
                "1:a:0",
                "-map",
                "0:a:0?",
                "-disposition:a:0",
                "default",
                "-metadata:s:a:0",
                "title=Dubbed",
                "-metadata:s:a:1",
                "title=Original",
            ]
        )
    else:
        base_args.extend(["-map", "0:v:0", "-map", "1:a:0", "-disposition:a:0", "default"])

    base_args.extend(["-async", "1", "-shortest"])

    if settings.encode_prefer_videotoolbox:
        try:
            vt_args = [
                "-hwaccel",
                "videotoolbox",
                *base_args,
            ]
            if vf:
                vt_args.extend(["-vf", ",".join(vf)])
            vt_args.extend(["-c:v", "h264_videotoolbox", "-b:v", "2M", "-movflags", "+faststart", output_path])
            run_ffmpeg(vt_args)
            return output_path
        except RuntimeError:
            pass

    try:
        _run_libx264(base_args, vf, output_path, preset="medium", crf="20")
    except RuntimeError:
        try:
            _run_libx264(base_args, vf, output_path, preset="ultrafast", crf="28")
        except RuntimeError:
            _run_libx264(base_args, [], output_path, preset="ultrafast", crf="28")
    return output_path
