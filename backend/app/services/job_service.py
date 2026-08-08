import uuid
from datetime import datetime, timezone

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.job import Job, JobStatus
from app.schemas.job import JobCreate


async def create_job(session: AsyncSession, user_id: uuid.UUID, payload: JobCreate) -> Job:
    job = Job(
        user_id=user_id,
        source_filename=payload.source_filename,
        target_language=payload.target_language,
        input_url=payload.input_url,
        options=payload.options.model_dump(),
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
    job.current_stage = stage
    job.progress = percent
    job.status = status
    await session.commit()
    await session.refresh(job)
    return job


async def mark_job_completed(
    session: AsyncSession, job: Job, output_url: str, srt_url: str | None, vtt_url: str | None, elapsed: float
) -> Job:
    job.status = JobStatus.completed
    job.progress = 100
    job.current_stage = "completed"
    job.output_url = output_url
    job.srt_url = srt_url
    job.vtt_url = vtt_url
    job.processing_time_seconds = elapsed
    job.completed_at = datetime.now(timezone.utc)
    await session.commit()
    await session.refresh(job)
    return job


async def mark_job_failed(session: AsyncSession, job: Job, message: str) -> Job:
    job.status = JobStatus.failed
    job.error_message = message
    job.current_stage = "failed"
    await session.commit()
    await session.refresh(job)
    return job
