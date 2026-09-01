import asyncio
import json
import shutil
import subprocess
import time
import uuid
from pathlib import Path

import httpx
from celery import Task
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import get_settings
from app.database import SessionLocal
from app.models.account import GlossaryEntry
from app.models.job import Job, JobStatus
from app.models.user import User
from app.pipeline.compose import compose_video
from app.pipeline.evaluation.metrics import compute_pipeline_metrics
from app.pipeline.gender import detect_gender, resolve_voice_gender
from app.pipeline.lipsync import apply_lipsync
from app.pipeline.normalize import normalize_video
from app.pipeline.providers.opus_mt import opus_mt_available
from app.pipeline.providers.translation import licensed_provider_name
from app.pipeline.subtitles import generate_subtitles
from app.pipeline.transcribe import transcribe_parallel
from app.pipeline.translate import _is_valid_translation, translate_all
from app.pipeline.tts import resolve_tts_language, synthesize_tts_aligned
from app.pipeline.voice_clone import compute_speaker_embedding, extract_reference_clip
from app.services.billing_service import add_usage, ensure_usage_period, remaining_minutes
from app.services.job_service import (
    CANCELLED_MESSAGE,
    is_cancelled,
    mark_job_completed,
    mark_job_failed,
    save_job_segments,
    update_job_progress,
)
from app.services.storage_service import storage_service
from app.services.webhook_service import dispatch_job_event
from app.utils.ffmpeg import ensure_dir, run_ffmpeg
from app.utils.plans import get_plan
from app.utils.progress import publish_progress
from celery_worker import celery_app

settings = get_settings()


class JobCancelled(RuntimeError):
    """Raised when the user cancels a job that is already running."""


def _translation_provider_label(source_lang: str | None, target_lang: str) -> str:
    provider = settings.effective_translation_provider
    src = (source_lang or "en").split("-", 1)[0]
    if provider == "opus_mt" or (provider == "auto" and opus_mt_available(src, target_lang)):
        return "opus_mt"
    licensed = licensed_provider_name()
    if licensed:
        return licensed
    return "google_gtx"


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


async def _abort_if_cancelled(session: AsyncSession, job: Job) -> None:
    await session.refresh(job)
    if is_cancelled(job):
        raise JobCancelled(CANCELLED_MESSAGE)


async def _glossary_terms(session: AsyncSession, job: Job) -> list[tuple[str, str]]:
    raw_id = (job.options or {}).get("glossary_id")
    if not raw_id:
        return []
    try:
        glossary_id = uuid.UUID(str(raw_id))
    except ValueError:
        return []
    result = await session.execute(select(GlossaryEntry).where(GlossaryEntry.glossary_id == glossary_id))
    return [(entry.source_term, entry.target_term) for entry in result.scalars().all() if entry.source_term]


async def _enforce_quota(session: AsyncSession, job: Job, duration_seconds: float) -> None:
    user = await session.get(User, job.user_id)
    if not user:
        return
    user = await ensure_usage_period(session, user)
    remaining = remaining_minutes(user) * 60.0
    if duration_seconds > remaining + 1:
        raise RuntimeError("This video is longer than your remaining monthly minutes. Upgrade to continue.")
    job.duration_seconds = duration_seconds


async def _finish_media(
    session: AsyncSession,
    job: Job,
    job_id: str,
    normalized_path: str,
    audio_path: str,
    dubbed_path: str,
    translated_segments: list[dict],
    options: dict,
    started_at: float,
    temp_dir: Path,
) -> None:
    user = await session.get(User, job.user_id)
    plan = get_plan(getattr(user, "plan", None) if user else None)
    watermark = options.get("watermark")
    if watermark is None:
        watermark = plan.watermark
    compose_input = normalized_path
    lipsync_status = options.get("lipsync_status")
    if options.get("lip_sync") and plan.lip_sync:
        _progress(job_id, "lipsync", 88, "Aligning picture to dubbed speech")
        lipsync_path = str(temp_dir / "lipsync.mp4")
        result = apply_lipsync(normalized_path, dubbed_path, lipsync_path)
        compose_input = result["path"]
        lipsync_status = result["status"]
        options = {**options, "lipsync_status": lipsync_status}
        job.options = options

    if settings.collect_pipeline_metrics:
        source_texts = [(seg.get("text") or "").strip() for seg in translated_segments if (seg.get("text") or "").strip()]
        translated_texts = [
            (seg.get("translated") or "").strip() for seg in translated_segments if (seg.get("translated") or "").strip()
        ]
        options = {
            **options,
            "pipeline_metrics": compute_pipeline_metrics(
                reference_transcript=" ".join(source_texts) if source_texts else None,
                hypothesis_transcript=" ".join(translated_texts) if translated_texts else None,
                source_segments=source_texts,
                translated_segments=translated_texts,
                dubbed_audio_path=dubbed_path,
                video_path=compose_input,
                lipsync_status=lipsync_status,
            ),
        }
        job.options = options

    subtitle_paths = generate_subtitles(translated_segments, str(temp_dir), "localized")
    final_path = str(temp_dir / "final_localized.mp4")
    compose_video(
        compose_input,
        dubbed_path,
        subtitle_paths["ass"],
        final_path,
        burn_subtitles=options.get("subtitle_burn", True),
        keep_original_audio=options.get("keep_original_audio", False),
        watermark=bool(watermark),
        loudness_normalize=options.get("loudness_normalize", True),
    )
    await update_job_progress(session, job, "composing", 95)
    _progress(job_id, "composing", 95, "Composed final localized video")

    output_key = f"outputs/{job_id}/final_localized.mp4"
    srt_key = f"outputs/{job_id}/localized.srt"
    vtt_key = f"outputs/{job_id}/localized.vtt"
    original_key = f"outputs/{job_id}/original.wav"
    output_url = storage_service.upload_file(final_path, output_key)
    srt_url = storage_service.upload_file(subtitle_paths["srt"], srt_key)
    vtt_url = storage_service.upload_file(subtitle_paths["vtt"], vtt_key)
    original_audio_url = storage_service.upload_file(audio_path, original_key)
    elapsed = time.perf_counter() - started_at
    billed = float(job.duration_seconds or 0)
    await _abort_if_cancelled(session, job)
    await mark_job_completed(
        session,
        job,
        output_url=output_url,
        srt_url=srt_url,
        vtt_url=vtt_url,
        elapsed=elapsed,
        original_audio_url=original_audio_url,
        translation_provider=options.get("translation_provider") or licensed_provider_name() or "google_gtx",
        billed_seconds=billed,
        segments=translated_segments,
    )
    if user:
        await add_usage(session, user, billed)
    await dispatch_job_event(session, job, "job.completed")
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


async def _run_pipeline_async(job_id: str, video_url: str, target_lang: str, options: dict, rerender: bool = False) -> None:
    started_at = time.perf_counter()
    temp_dir = ensure_dir(Path(settings.temp_dir) / job_id)
    input_path = str(temp_dir / "input.mp4")
    normalized_path = str(temp_dir / "normalized.mp4")
    audio_path = str(temp_dir / "audio.wav")
    dubbed_path = str(temp_dir / "dubbed.wav")

    async with SessionLocal() as session:
        job = await _get_job(session, job_id)
        try:
            await _abort_if_cancelled(session, job)
            await update_job_progress(session, job, "processing", 2, JobStatus.processing)
            _progress(job_id, "normalizing", 5, "Downloading source video")
            _download_file(video_url, input_path)
            await _abort_if_cancelled(session, job)

            normalize_video(input_path, normalized_path)
            await update_job_progress(session, job, "normalizing", 15)
            _progress(job_id, "normalizing", 15, "Video normalization completed")
            await _abort_if_cancelled(session, job)

            _extract_audio(normalized_path, audio_path)
            video_duration = _probe_video_duration_seconds(normalized_path)
            await _enforce_quota(session, job, video_duration)

            gender_info = await asyncio.to_thread(detect_gender, audio_path)
            resolved_gender = resolve_voice_gender(options.get("voice_gender"), gender_info)
            options = {
                **options,
                "detected_gender": gender_info.get("label"),
                "gender_confidence": gender_info.get("confidence"),
                "gender_method": gender_info.get("method"),
                "resolved_voice_gender": resolved_gender,
            }
            job.options = options
            _progress(job_id, "transcribing", 22, f"Speaker gender detected ({gender_info.get('label')})")

            speaker_wav: str | None = None
            if options.get("voice_clone"):
                ref_path = str(temp_dir / "speaker_ref.wav")
                speaker_wav = await asyncio.to_thread(extract_reference_clip, audio_path, ref_path)
                embedding = await asyncio.to_thread(compute_speaker_embedding, speaker_wav)
                if embedding:
                    options = {**options, "speaker_embedding_dim": len(embedding)}
                    job.options = options

            if rerender and job.segments:
                translated_segments = list(job.segments)
                await update_job_progress(session, job, "editing", 50)
                _progress(job_id, "editing", 50, "Re-rendering from edited script")
            else:
                await update_job_progress(session, job, "transcribing", 25)
                _progress(job_id, "transcribing", 25, "Audio extracted")
                segments, detected_lang = await asyncio.wait_for(
                    asyncio.to_thread(transcribe_parallel, audio_path), timeout=20 * 60
                )
                if detected_lang:
                    job.source_language = detected_lang
                if not segments:
                    raise RuntimeError(
                        "No speech was detected in the uploaded video audio. Try a clearer clip or disable voice dubbing."
                    )
                await update_job_progress(session, job, "transcribing", 45)
                _progress(job_id, "transcribing", 45, f"Transcribed {len(segments)} segments")
                await _abort_if_cancelled(session, job)

                await update_job_progress(session, job, "translating", 48)
                _progress(job_id, "translating", 48, f"Translating {len(segments)} segments")

                async def _on_translate_progress(done: int, total: int) -> None:
                    percent = 48 + int((done / max(total, 1)) * 16)
                    await update_job_progress(session, job, "translating", percent)
                    _progress(job_id, "translating", percent, f"Translated {done}/{total} segments")

                glossary_terms = await _glossary_terms(session, job)
                source_lang = job.source_language or detected_lang or "en"
                translated_segments = await translate_all(
                    segments,
                    target_lang=target_lang,
                    on_progress=_on_translate_progress,
                    glossary_terms=glossary_terms,
                    source_lang=source_lang,
                )
                options = {
                    **options,
                    "translation_provider": _translation_provider_label(source_lang, target_lang),
                }
                job.options = options

                non_empty = [seg for seg in translated_segments if (seg.get("translated") or "").strip()]
                if not non_empty:
                    raise RuntimeError("Translation produced no usable text; please retry or pick another language.")
                valid_count = sum(1 for seg in non_empty if _is_valid_translation(seg["translated"], target_lang))
                quality_ratio = valid_count / len(non_empty)
                if quality_ratio < 0.2:
                    _progress(
                        job_id,
                        "translating",
                        64,
                        f"Translation quality soft-pass ({valid_count}/{len(non_empty)}); continuing",
                    )
                await save_job_segments(session, job, translated_segments)
                await update_job_progress(session, job, "translating", 65)
                _progress(job_id, "translating", 65, "Translation complete")
                await _abort_if_cancelled(session, job)

            if options.get("voice_dubbing", True):
                resolve_tts_language(target_lang)
                if video_duration <= 0:
                    video_duration = max((seg.get("end", 0.0) for seg in translated_segments), default=0.0)
                synthesize_tts_aligned(
                    translated_segments,
                    target_lang,
                    dubbed_path,
                    total_duration_seconds=video_duration,
                    speaker_wav=speaker_wav,
                    voice_gender=options.get("resolved_voice_gender"),
                )
            else:
                dubbed_path = audio_path
            await update_job_progress(session, job, "synthesizing", 82)
            _progress(job_id, "synthesizing", 82, "Voice synthesis complete")
            await _abort_if_cancelled(session, job)

            await _finish_media(
                session,
                job,
                job_id,
                normalized_path,
                audio_path,
                dubbed_path,
                translated_segments,
                options,
                started_at,
                temp_dir,
            )
        except JobCancelled:
            publish_progress(job_id, {"type": "error", "message": CANCELLED_MESSAGE})
            return
        except httpx.ReadTimeout as exc:
            msg = "Translation request timed out. Please retry; if it persists, try a shorter clip."
            await mark_job_failed(session, job, msg)
            await dispatch_job_event(session, job, "job.failed")
            publish_progress(job_id, {"type": "error", "message": msg})
            raise RuntimeError(msg) from exc
        except httpx.ConnectError as exc:
            msg = "Cannot reach the translation provider. Check your internet connection and try again."
            await mark_job_failed(session, job, msg)
            await dispatch_job_event(session, job, "job.failed")
            publish_progress(job_id, {"type": "error", "message": msg})
            raise RuntimeError(msg) from exc
        except httpx.HTTPError as exc:
            msg = "Translation HTTP request failed. Please retry."
            await mark_job_failed(session, job, msg)
            await dispatch_job_event(session, job, "job.failed")
            publish_progress(job_id, {"type": "error", "message": msg})
            raise RuntimeError(msg) from exc
        except Exception as exc:
            await mark_job_failed(session, job, str(exc))
            await dispatch_job_event(session, job, "job.failed")
            publish_progress(job_id, {"type": "error", "message": str(exc)})
            raise
        finally:
            shutil.rmtree(temp_dir, ignore_errors=True)


@celery_app.task(bind=True, name="pipeline.run")
def run_pipeline(self: Task, job_id: str, video_url: str, target_lang: str, options: dict) -> None:
    asyncio.run(_run_pipeline_async(job_id=job_id, video_url=video_url, target_lang=target_lang, options=options))


@celery_app.task(bind=True, name="pipeline.rerender")
def rerender_pipeline(self: Task, job_id: str, video_url: str, target_lang: str, options: dict) -> None:
    asyncio.run(
        _run_pipeline_async(job_id=job_id, video_url=video_url, target_lang=target_lang, options=options, rerender=True)
    )
