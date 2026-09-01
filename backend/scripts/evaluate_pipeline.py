#!/usr/bin/env python3
"""Evaluate pipeline metrics (WER, BLEU, MOS proxy, LSE) for research reporting."""

from __future__ import annotations

import argparse
import json
from pathlib import Path

from app.pipeline.evaluation.metrics import compute_pipeline_metrics


def main() -> None:
    parser = argparse.ArgumentParser(description="Compute Voice Versa pipeline evaluation metrics")
    parser.add_argument("--reference", help="Reference transcript text file")
    parser.add_argument("--hypothesis", help="Hypothesis / ASR transcript text file")
    parser.add_argument("--source-segments", help="JSON list of source segment strings")
    parser.add_argument("--translated-segments", help="JSON list of translated segment strings")
    parser.add_argument("--dubbed-audio", help="Path to dubbed WAV/MP3")
    parser.add_argument("--video", help="Path to lipsync/final video")
    parser.add_argument("--lipsync-status", choices=["wav2lip", "time_remap", "copy"], default=None)
    args = parser.parse_args()

    def _read_text(path: str | None) -> str | None:
        if not path:
            return None
        return Path(path).read_text(encoding="utf-8").strip()

    def _read_json_list(path: str | None) -> list[str] | None:
        if not path:
            return None
        data = json.loads(Path(path).read_text(encoding="utf-8"))
        if not isinstance(data, list):
            raise ValueError(f"{path} must contain a JSON list")
        return [str(item) for item in data]

    metrics = compute_pipeline_metrics(
        reference_transcript=_read_text(args.reference),
        hypothesis_transcript=_read_text(args.hypothesis),
        source_segments=_read_json_list(args.source_segments),
        translated_segments=_read_json_list(args.translated_segments),
        dubbed_audio_path=args.dubbed_audio,
        video_path=args.video,
        lipsync_status=args.lipsync_status,
    )
    print(json.dumps(metrics, indent=2))


if __name__ == "__main__":
    main()
