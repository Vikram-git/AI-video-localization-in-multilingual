from app.utils.ffmpeg import run_ffmpeg


def _escape_subtitle_path(path: str) -> str:
    # FFmpeg filter parser treats ':' and ',' as separators.
    # Escape them explicitly and wrap in single quotes for safety.
    return (
        path.replace("\\", "\\\\")
        .replace(":", "\\:")
        .replace(",", "\\,")
        .replace("'", "\\'")
    )


def compose_video(input_video: str, dubbed_audio: str, ass_subtitle: str, output_path: str, burn_subtitles: bool = True) -> str:
    vf_args = [f"subtitles=filename='{_escape_subtitle_path(ass_subtitle)}'"] if burn_subtitles else []
    base_args = [
        "-i",
        input_video,
        "-i",
        dubbed_audio,
        "-c:a",
        "aac",
        "-map",
        "0:v:0",
        "-map",
        "1:a:0",
        "-disposition:a:0",
        "default",
        "-async",
        "1",
        "-shortest",
    ]
    if vf_args:
        base_args.extend(["-vf", ",".join(vf_args)])

    try:
        run_ffmpeg(
            [
                "-hwaccel",
                "videotoolbox",
                *base_args,
                "-c:v",
                "h264_videotoolbox",
                "-b:v",
                "2M",
                "-movflags",
                "+faststart",
                output_path,
            ]
        )
    except RuntimeError:
        try:
            run_ffmpeg(
                [*base_args, "-c:v", "libx264", "-preset", "ultrafast", "-crf", "28", "-movflags", "+faststart", output_path]
            )
        except RuntimeError:
            fallback_args = [arg for arg in base_args if arg not in {"-vf", ",".join(vf_args)}]
            run_ffmpeg(
                [
                    *fallback_args,
                    "-c:v",
                    "libx264",
                    "-preset",
                    "ultrafast",
                    "-crf",
                    "28",
                    "-movflags",
                    "+faststart",
                    output_path,
                ]
            )
    return output_path
