from pathlib import Path

import pysubs2


def generate_subtitles(segments: list[dict], output_dir: str, base_name: str = "localized") -> dict[str, str]:
    subs = pysubs2.SSAFile()
    for seg in segments:
        subs.append(
            pysubs2.SSAEvent(
                start=int(seg["start"] * 1000),
                end=int(seg["end"] * 1000),
                text=seg.get("translated") or seg.get("text", ""),
            )
        )

    style = subs.styles["Default"]
    style.fontname = "Arial"
    style.fontsize = 20
    style.primarycolor = pysubs2.Color(255, 255, 255, 0)
    style.outlinecolor = pysubs2.Color(0, 0, 0, 0)
    style.alignment = pysubs2.Alignment.BOTTOM_CENTER
    style.outline = 2.0

    root = Path(output_dir)
    srt_path = str(root / f"{base_name}.srt")
    vtt_path = str(root / f"{base_name}.vtt")
    ass_path = str(root / f"{base_name}.ass")
    subs.save(srt_path, format_="srt")
    subs.save(vtt_path, format_="vtt")
    subs.save(ass_path, format_="ass")
    return {"srt": srt_path, "vtt": vtt_path, "ass": ass_path}
