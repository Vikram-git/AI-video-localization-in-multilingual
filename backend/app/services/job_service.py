import uuid
from datetime import datetime, timedelta, timezone

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.job import Job, JobStatus
from app.models.user import User
from app.schemas.job import JobCreate
from app.services.billing_service import ensure_usage_period, remaining_minutes
from app.utils.plans import get_plan

STALE_JOB_MINUTES = 30


async def fail_stale_jobs(session: AsyncSession, user_id: uuid.UUID) -> None:
    cutoff = datetime.now(timezone.utc) - timedelta(minutes=STALE_JOB_MINUTES)
    result = await session.execute(
        select(Job).where(
            Job.user_id == user_id,
            Job.status.in_((JobStatus.queued, JobStatus.processing)),
            Job.created_at < cutoff,
        )
    )
    stale = list(result.scalars().all())
    if not stale:
        return
    for job in stale:
        job.status = JobStatus.failed
        job.current_stage = "failed"
        job.error_message = "Job stalled. The worker likely restarted — retry the job."
    await session.commit()


async def create_job(session: AsyncSession, user_id: uuid.UUID, payload: JobCreate) -> Job:
    user = await session.get(User, user_id)
    if user:
        user = await ensure_usage_period(session, user)
        plan = get_plan(user.plan)
        await fail_stale_jobs(session, user_id)
        if remaining_minutes(user) <= 0:
            raise PermissionError("Monthly localization minutes are used up for this plan.")
        active = await session.execute(
            select(func.count(Job.id)).where(
                Job.user_id == user_id,
                Job.status.in_((JobStatus.queued, JobStatus.processing)),
            )
        )
        if int(active.scalar_one() or 0) >= plan.max_concurrent_jobs:
            raise PermissionError("Too many jobs are already running for this plan.")

    options = payload.options.model_dump()
    if payload.options.glossary_id:
        options["glossary_id"] = str(payload.options.glossary_id)
    job = Job(
        user_id=user_id,
        parent_job_id=payload.parent_job_id,
        source_filename=payload.source_filename,
        target_language=payload.target_language,
        input_url=payload.input_url,
        options=options,
        status=JobStatus.queued,
        progress=0,
        current_stage="queued",
    )
    session.add(job)
    await session.commit()
    await session.refresh(job)
    return job


async def list_jobs(session: AsyncSession, user_id: uuid.UUID, page: int, page_size: int) -> tuple[list[Job], int]:
    total_result = await session.execute(select(func.count(Job.id)).where(Job.user_id == user_id))
    total = total_result.scalar_one()
    result = await session.execute(
        select(Job)
        .where(Job.user_id == user_id)
        .order_by(Job.created_at.desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
    )
    return list(result.scalars().all()), total


async def update_job_progress(
    session: AsyncSession, job: Job, stage: str, percent: int, status: JobStatus = JobStatus.processing
) -> Job:
    await session.refresh(job)
    if is_cancelled(job):
        return job
    job.current_stage = stage
    job.progress = percent
    job.status = status
    await session.commit()
    await session.refresh(job)
    return job


async def save_job_segments(session: AsyncSession, job: Job, segments: list[dict]) -> Job:
    job.segments = segments
    await session.commit()
    await session.refresh(job)
    return job


async def mark_job_completed(
    session: AsyncSession,
    job: Job,
    output_url: str,
    srt_url: str | None,
    vtt_url: str | None,
    elapsed: float,
    original_audio_url: str | None = None,
    translation_provider: str | None = None,
    billed_seconds: float | None = None,
    segments: list[dict] | None = None,
) -> Job:
    await session.refresh(job)
    if is_cancelled(job):
        return job
    job.status = JobStatus.completed
    job.progress = 100
    job.current_stage = "completed"
    job.output_url = output_url
    job.srt_url = srt_url
    job.vtt_url = vtt_url
    job.original_audio_url = original_audio_url
    if translation_provider:
        job.translation_provider = translation_provider
    if billed_seconds is not None:
        job.billed_seconds = billed_seconds
        job.duration_seconds = billed_seconds
    if segments is not None:
        job.segments = segments
    job.processing_time_seconds = elapsed
    job.completed_at = datetime.now(timezone.utc)
    await session.commit()
    await session.refresh(job)
    return job


CANCELLED_MESSAGE = "Cancelled by user"


def is_cancelled(job: Job) -> bool:
    return job.status == JobStatus.failed and job.error_message == CANCELLED_MESSAGE


async def mark_job_failed(session: AsyncSession, job: Job, message: str) -> Job:
    if is_cancelled(job) and message != CANCELLED_MESSAGE:
        return job
    job.status = JobStatus.failed
    job.error_message = message
    job.current_stage = "cancelled" if message == CANCELLED_MESSAGE else "failed"
    await session.commit()
    await session.refresh(job)
    return job


async def reset_job_for_retry(session: AsyncSession, job: Job) -> Job:
    job.status = JobStatus.queued
    job.progress = 0
    job.current_stage = "queued"
    job.error_message = None
    job.output_url = None
    job.srt_url = None
    job.vtt_url = None
    job.original_audio_url = None
    job.processing_time_seconds = None
    job.completed_at = None
    await session.commit()
    await session.refresh(job)
    return job
