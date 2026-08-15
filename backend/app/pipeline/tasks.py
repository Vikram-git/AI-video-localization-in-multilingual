import asyncio
import json
import shutil
import subprocess
import time
import uuid
from pathlib import Path

import httpx
from celery import Task
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import get_settings
from app.database import SessionLocal
from app.models.job import Job, JobStatus
from app.pipeline.compose import compose_video
from app.pipeline.normalize import normalize_video
from app.pipeline.subtitles import generate_subtitles
from app.pipeline.transcribe import transcribe_parallel
from app.pipeline.translate import _is_valid_translation, translate_all
from app.pipeline.tts import resolve_tts_language, synthesize_tts_aligned
from app.services.job_service import mark_job_completed, mark_job_failed, update_job_progress
from app.services.storage_service import storage_service
from app.utils.ffmpeg import ensure_dir, run_ffmpeg
from app.utils.progress import publish_progress
from celery_worker import celery_app

settings = get_settings()


def _progress(job_id: str, stage: str, percent: int, message: str) -> None:
    publish_progress(job_id, {"type": "progress", "stage": stage, "percent": percent, "message": message})


def _download_file(url: str, target_path: str) -> None:
    # Relative / local-file URLs are served from disk (Dev Tunnel friendly).
    if url.startswith("/") or "/upload/local-file/" in url:
        key = storage_service.object_key_from_url(url if "://" in url else f"http://local{url}")
        source = storage_service.local_file_path(key)
        if source.exists():
            shutil.copy2(source, target_path)
            return
        if url.startswith("/"):
            url = f"http://127.0.0.1:8000{url}"
    with httpx.Client(timeout=120.0) as client:
        response = client.get(url)
        response.raise_for_status()
        Path(target_path).write_bytes(response.content)


def _extract_audio(video_path: str, audio_path: str) -> None:
    run_ffmpeg(["-i", video_path, "-vn", "-acodec", "pcm_s16le", "-ar", "16000", "-ac", "1", audio_path])


def _probe_video_duration_seconds(video_path: str) -> float:
    try:
        result = subprocess.run(
            [
                "ffprobe",
                "-v",
                "error",
                "-show_entries",
                "format=duration",
                "-of",
                "json",
                video_path,
            ],
            check=True,
            capture_output=True,
            text=True,
        )
        data = json.loads(result.stdout or "{}")
        return float(data.get("format", {}).get("duration", 0.0))
    except (subprocess.CalledProcessError, ValueError, json.JSONDecodeError):
        return 0.0


async def _get_job(session: AsyncSession, job_id: str) -> Job:
    job = await session.get(Job, uuid.UUID(job_id))
    if not job:
        raise ValueError("Job not found")
    return job


async def _run_pipeline_async(job_id: str, video_url: str, target_lang: str, options: dict) -> None:
    started_at = time.perf_counter()
    temp_dir = ensure_dir(Path(settings.temp_dir) / job_id)
    input_path = str(temp_dir / "input.mp4")
    normalized_path = str(temp_dir / "normalized.mp4")
    audio_path = str(temp_dir / "audio.wav")
    dubbed_path = str(temp_dir / "dubbed.wav")
    final_path = str(temp_dir / "final_localized.mp4")

    async with SessionLocal() as session:
        job = await _get_job(session, job_id)
        try:
            await update_job_progress(session, job, "processing", 2, JobStatus.processing)
            _progress(job_id, "normalizing", 5, "Downloading source video")
            _download_file(video_url, input_path)

            normalize_video(input_path, normalized_path)
            await update_job_progress(session, job, "normalizing", 15)
            _progress(job_id, "normalizing", 15, "Video normalization completed")

            _extract_audio(normalized_path, audio_path)
            await update_job_progress(session, job, "transcribing", 25)
            _progress(job_id, "transcribing", 25, "Audio extracted")
            # Run transcription in a worker thread and enforce an upper bound to avoid endless "processing".
            segments = await asyncio.wait_for(asyncio.to_thread(transcribe_parallel, audio_path), timeout=20 * 60)
            if not segments:
                raise RuntimeError("No speech was detected in the uploaded video audio. Try a clearer clip or disable voice dubbing.")
            await update_job_progress(session, job, "transcribing", 45)
            _progress(job_id, "transcribing", 45, f"Transcribed {len(segments)} segments")

            await update_job_progress(session, job, "translating", 48)
            _progress(job_id, "translating", 48, f"Translating {len(segments)} segments")

            async def _on_translate_progress(done: int, total: int) -> None:
                # Map translation progress into 48 → 64.
                percent = 48 + int((done / max(total, 1)) * 16)
                await update_job_progress(session, job, "translating", percent)
                _progress(job_id, "translating", percent, f"Translated {done}/{total} segments")

            translated_segments = await translate_all(
                segments,
                target_lang=target_lang,
                on_progress=_on_translate_progress,
            )

            non_empty = [seg for seg in translated_segments if (seg.get("translated") or "").strip()]
            if not non_empty:
                raise RuntimeError(
                    "Translation produced no usable text; please retry or pick another language."
                )
            # Soft gate: continue with whatever usable text we have. Strict script checks used
            # to abort whole jobs after stale Redis cache returned English for Tamil/etc.
            valid_count = sum(1 for seg in non_empty if _is_valid_translation(seg["translated"], target_lang))
            quality_ratio = valid_count / len(non_empty)
            if quality_ratio < 0.2:
                _progress(
                    job_id,
                    "translating",
                    64,
                    f"Translation quality soft-pass ({valid_count}/{len(non_empty)}); continuing",
                )

            subtitle_paths = generate_subtitles(translated_segments, str(temp_dir), "localized")
            await update_job_progress(session, job, "translating", 65)
            _progress(job_id, "translating", 65, "Translation complete")

            if options.get("voice_dubbing", True):
                resolve_tts_language(target_lang)
                video_duration = _probe_video_duration_seconds(normalized_path)
                if video_duration <= 0:
                    video_duration = max((seg.get("end", 0.0) for seg in translated_segments), default=0.0)
                synthesize_tts_aligned(
                    translated_segments,
                    target_lang,
                    dubbed_path,
                    total_duration_seconds=video_duration,
                )
            else:
                dubbed_path = audio_path
            await update_job_progress(session, job, "synthesizing", 82)
            _progress(job_id, "synthesizing", 82, "Voice synthesis complete")

            compose_video(
                normalized_path,
                dubbed_path,
                subtitle_paths["ass"],
                final_path,
                burn_subtitles=options.get("subtitle_burn", True),
            )
            await update_job_progress(session, job, "composing", 95)
            _progress(job_id, "composing", 95, "Composed final localized video")

            output_key = f"outputs/{job_id}/final_localized.mp4"
            srt_key = f"outputs/{job_id}/localized.srt"
            vtt_key = f"outputs/{job_id}/localized.vtt"
            output_url = storage_service.upload_file(final_path, output_key)
            srt_url = storage_service.upload_file(subtitle_paths["srt"], srt_key)
            vtt_url = storage_service.upload_file(subtitle_paths["vtt"], vtt_key)

            elapsed = time.perf_counter() - started_at
            await mark_job_completed(session, job, output_url=output_url, srt_url=srt_url, vtt_url=vtt_url, elapsed=elapsed)
            publish_progress(
                job_id,
                {
                    "type": "completed",
                    "output_url": output_url,
                    "srt_url": srt_url,
                    "vtt_url": vtt_url,
                    "processing_time": round(elapsed, 2),
                },
            )
        except httpx.ReadTimeout as exc:
            msg = "Translation request timed out. Please retry; if it persists, try a shorter clip."
            await mark_job_failed(session, job, msg)
            publish_progress(job_id, {"type": "error", "message": msg})
            raise RuntimeError(msg) from exc
        except httpx.ConnectError as exc:
            msg = "Cannot reach Google Translate. Check your internet connection and try again."
            await mark_job_failed(session, job, msg)
            publish_progress(job_id, {"type": "error", "message": msg})
            raise RuntimeError(msg) from exc
        except httpx.HTTPError as exc:
            msg = f"Translation HTTP request failed: {exc}"
            await mark_job_failed(session, job, msg)
            publish_progress(job_id, {"type": "error", "message": msg})
            raise RuntimeError(msg) from exc
        except Exception as exc:
            await mark_job_failed(session, job, str(exc))
            publish_progress(job_id, {"type": "error", "message": str(exc)})
            raise
        finally:
            shutil.rmtree(temp_dir, ignore_errors=True)


@celery_app.task(bind=True, name="pipeline.run")
def run_pipeline(self: Task, job_id: str, video_url: str, target_lang: str, options: dict) -> None:
    asyncio.run(_run_pipeline_async(job_id=job_id, video_url=video_url, target_lang=target_lang, options=options))
