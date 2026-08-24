import uuid

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from app.config import get_settings
from app.database import get_db
from app.deps import get_current_user
from app.models.job import Job, JobStatus
from app.models.user import User
from app.schemas.job import (
    JobCreate,
    JobListResponse,
    JobRead,
    JobSegmentsResponse,
    JobSegmentsUpdate,
)
from app.services.job_service import CANCELLED_MESSAGE, create_job, list_jobs, mark_job_failed, reset_job_for_retry, save_job_segments
from app.services.storage_service import storage_service
from app.utils.plans import get_plan
from celery_worker import celery_app

router = APIRouter(prefix="/jobs", tags=["jobs"])
settings = get_settings()


async def _owned_job(db: AsyncSession, job_id: uuid.UUID, user: User) -> Job:
    result = await db.execute(select(Job).where(Job.id == job_id, Job.user_id == user.id))
    job = result.scalar_one_or_none()
    if not job:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"error": "Not Found", "detail": "Job not found", "code": "JOB_NOT_FOUND"},
        )
    return job


def _enqueue_pipeline(job: Job, rerender: bool = False) -> None:
    celery_app.send_task(
        "pipeline.rerender" if rerender else "pipeline.run",
        kwargs={
            "job_id": str(job.id),
            "video_url": job.input_url,
            "target_lang": job.target_language,
            "options": job.options or {},
        },
    )


def _serialize_job(job: Job) -> JobRead:
    data = JobRead.model_validate(job)
    data.output_url = storage_service.accessible_url(data.output_url)
    data.srt_url = storage_service.accessible_url(data.srt_url)
    data.vtt_url = storage_service.accessible_url(data.vtt_url)
    data.input_url = storage_service.accessible_url(data.input_url) or data.input_url
    data.original_audio_url = storage_service.accessible_url(data.original_audio_url)
    return data


def _target_languages(payload: JobCreate) -> list[str]:
    langs = [payload.target_language, *(payload.target_languages or [])]
    seen: list[str] = []
    for lang in langs:
        cleaned = (lang or "").strip()
        if cleaned and cleaned not in seen:
            seen.append(cleaned)
    return seen


@router.post("", response_model=JobRead)
async def create_job_endpoint(
    payload: JobCreate, db: AsyncSession = Depends(get_db), user: User = Depends(get_current_user)
) -> JobRead:
    plan = get_plan(getattr(user, "plan", None))
    langs = _target_languages(payload)
    if len(langs) > plan.max_targets_per_upload:
        raise HTTPException(
            status_code=status.HTTP_402_PAYMENT_REQUIRED,
            detail={
                "error": "Plan limit",
                "detail": f"{plan.label} allows {plan.max_targets_per_upload} target language(s) per upload.",
                "code": "PLAN_TARGET_LIMIT",
            },
        )
    if (payload.options.lip_sync or payload.options.voice_clone) and not plan.lip_sync:
        raise HTTPException(
            status_code=status.HTTP_402_PAYMENT_REQUIRED,
            detail={"error": "Plan limit", "detail": "Lip-sync and voice clone require Creator or Team.", "code": "PLAN_FEATURE_LOCKED"},
        )
    created: list[Job] = []
    parent_id = None
    try:
        for lang in langs:
            child = payload.model_copy(update={"target_language": lang, "parent_job_id": parent_id, "target_languages": []})
            job = await create_job(db, user.id, child)
            created.append(job)
            if parent_id is None:
                parent_id = job.id
            _enqueue_pipeline(job)
    except PermissionError as exc:
        raise HTTPException(
            status_code=status.HTTP_402_PAYMENT_REQUIRED,
            detail={"error": "Plan limit", "detail": str(exc), "code": "PLAN_QUOTA"},
        ) from exc
    return _serialize_job(created[0])


@router.get("", response_model=JobListResponse)
async def list_jobs_endpoint(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
) -> JobListResponse:
    items, total = await list_jobs(db, user.id, page, page_size)
    return JobListResponse(items=[_serialize_job(item) for item in items], page=page, page_size=page_size, total=total)


@router.get("/{job_id}", response_model=JobRead)
async def get_job(job_id: uuid.UUID, db: AsyncSession = Depends(get_db), user: User = Depends(get_current_user)) -> JobRead:
    return _serialize_job(await _owned_job(db, job_id, user))


@router.get("/{job_id}/segments", response_model=JobSegmentsResponse)
async def get_job_segments(
    job_id: uuid.UUID, db: AsyncSession = Depends(get_db), user: User = Depends(get_current_user)
) -> JobSegmentsResponse:
    job = await _owned_job(db, job_id, user)
    return JobSegmentsResponse(job_id=job.id, segments=job.segments or [])


@router.put("/{job_id}/segments", response_model=JobSegmentsResponse)
async def update_job_segments(
    job_id: uuid.UUID,
    payload: JobSegmentsUpdate,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
) -> JobSegmentsResponse:
    job = await _owned_job(db, job_id, user)
    if job.status not in (JobStatus.completed, JobStatus.failed):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={"error": "Conflict", "detail": "Edit the script after the first pass finishes.", "code": "JOB_NOT_EDITABLE"},
        )
    await save_job_segments(db, job, [item.model_dump() for item in payload.segments])
    return JobSegmentsResponse(job_id=job.id, segments=payload.segments)


@router.post("/{job_id}/rerender", response_model=JobRead)
async def rerender_job(
    job_id: uuid.UUID, db: AsyncSession = Depends(get_db), user: User = Depends(get_current_user)
) -> JobRead:
    job = await _owned_job(db, job_id, user)
    if not job.segments:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={"error": "Bad Request", "detail": "This job has no editable script yet.", "code": "JOB_NO_SEGMENTS"},
        )
    if not job.input_url:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={"error": "Bad Request", "detail": "This job has no source video to re-render", "code": "JOB_INPUT_MISSING"},
        )
    job = await reset_job_for_retry(db, job)
    _enqueue_pipeline(job, rerender=True)
    return _serialize_job(job)


@router.post("/{job_id}/retry", response_model=JobRead)
async def retry_job(job_id: uuid.UUID, db: AsyncSession = Depends(get_db), user: User = Depends(get_current_user)) -> JobRead:
    job = await _owned_job(db, job_id, user)
    if job.status != JobStatus.failed:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={"error": "Conflict", "detail": "Only failed jobs can be retried", "code": "JOB_NOT_RETRYABLE"},
        )
    if not job.input_url:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={"error": "Bad Request", "detail": "This job has no source video to retry", "code": "JOB_INPUT_MISSING"},
        )
    job = await reset_job_for_retry(db, job)
    _enqueue_pipeline(job)
    return _serialize_job(job)


@router.post("/{job_id}/cancel", response_model=JobRead)
async def cancel_job(job_id: uuid.UUID, db: AsyncSession = Depends(get_db), user: User = Depends(get_current_user)) -> JobRead:
    job = await _owned_job(db, job_id, user)
    if job.status not in (JobStatus.queued, JobStatus.processing):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={"error": "Conflict", "detail": "Only queued or processing jobs can be cancelled", "code": "JOB_NOT_CANCELLABLE"},
        )
    job = await mark_job_failed(db, job, CANCELLED_MESSAGE)
    return _serialize_job(job)


@router.delete("/{job_id}")
async def delete_job(job_id: uuid.UUID, db: AsyncSession = Depends(get_db), user: User = Depends(get_current_user)) -> dict:
    job = await _owned_job(db, job_id, user)
    await db.delete(job)
    await db.commit()
    return {"ok": True}


@router.get("/{job_id}/download")
async def get_download_url(job_id: uuid.UUID, db: AsyncSession = Depends(get_db), user: User = Depends(get_current_user)) -> dict:
    result = await db.execute(select(Job).where(Job.id == job_id, Job.user_id == user.id))
    job = result.scalar_one_or_none()
    if not job or not job.output_url:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"error": "Not Found", "detail": "Output not found", "code": "JOB_OUTPUT_NOT_FOUND"},
        )
    key = storage_service.object_key_from_url(job.output_url)
    return {"url": storage_service.get_presigned_get_url(key, expires_seconds=settings.signed_url_ttl_seconds)}
