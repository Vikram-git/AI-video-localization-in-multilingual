import uuid

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.deps import get_current_user
from app.models.job import Job
from app.models.user import User
from app.schemas.job import JobCreate, JobListResponse, JobRead
from app.services.job_service import create_job, list_jobs
from app.services.storage_service import storage_service
from celery_worker import celery_app

router = APIRouter(prefix="/jobs", tags=["jobs"])


def _serialize_job(job: Job) -> JobRead:
    data = JobRead.model_validate(job)
    data.output_url = storage_service.accessible_url(data.output_url)
    data.srt_url = storage_service.accessible_url(data.srt_url)
    data.vtt_url = storage_service.accessible_url(data.vtt_url)
    data.input_url = storage_service.accessible_url(data.input_url) or data.input_url
    return data


@router.post("", response_model=JobRead)
async def create_job_endpoint(
    payload: JobCreate, db: AsyncSession = Depends(get_db), user: User = Depends(get_current_user)
) -> JobRead:
    job = await create_job(db, user.id, payload)
    celery_app.send_task(
        "pipeline.run",
        kwargs={
            "job_id": str(job.id),
            "video_url": payload.input_url,
            "target_lang": payload.target_language,
            "options": payload.options.model_dump(),
        },
    )
    return _serialize_job(job)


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
    result = await db.execute(select(Job).where(Job.id == job_id, Job.user_id == user.id))
    job = result.scalar_one_or_none()
    if not job:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"error": "Not Found", "detail": "Job not found", "code": "JOB_NOT_FOUND"},
        )
    return _serialize_job(job)


@router.delete("/{job_id}")
async def delete_job(job_id: uuid.UUID, db: AsyncSession = Depends(get_db), user: User = Depends(get_current_user)) -> dict:
    result = await db.execute(select(Job).where(Job.id == job_id, Job.user_id == user.id))
    job = result.scalar_one_or_none()
    if not job:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"error": "Not Found", "detail": "Job not found", "code": "JOB_NOT_FOUND"},
        )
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
    return {"url": storage_service.get_presigned_get_url(key)}
