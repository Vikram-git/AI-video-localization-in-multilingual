import uuid
from datetime import datetime, timezone
from types import SimpleNamespace

from app.main import app


class FakeResult:
    def __init__(self, value):
        self.value = value

    def scalar_one_or_none(self):
        return self.value


class FakeDb:
    def __init__(self, job):
        self.job = job

    async def execute(self, _query):
        return FakeResult(self.job)

    async def delete(self, _job):
        return None

    async def commit(self):
        return None

    async def refresh(self, _job):
        return None


def _sample_job(owner_id):
    return SimpleNamespace(
        id=uuid.uuid4(),
        user_id=owner_id,
        status="queued",
        source_filename="video.mp4",
        source_language=None,
        target_language="Tamil",
        duration_seconds=None,
        options={},
        progress=0,
        current_stage="queued",
        input_url="http://example/input.mp4",
        output_url="http://example/output.mp4",
        srt_url=None,
        vtt_url=None,
        error_message=None,
        processing_time_seconds=None,
        created_at=datetime.now(timezone.utc),
        completed_at=None,
    )


def test_create_job_enqueues_pipeline(authorized_client, fake_user, monkeypatch):
    from app.routers import jobs as jobs_router
    from app.database import get_db

    created_job = _sample_job(fake_user.id)

    async def _override_db():
        yield FakeDb(created_job)

    async def _create_job(_db, _user_id, _payload):
        return created_job

    called = {"sent": False}

    def _send_task(_name, kwargs):
        called["sent"] = True
        assert kwargs["job_id"] == str(created_job.id)

    monkeypatch.setattr(jobs_router, "create_job", _create_job)
    monkeypatch.setattr(jobs_router.celery_app, "send_task", _send_task)
    app.dependency_overrides[get_db] = _override_db

    response = authorized_client.post(
        "/api/v1/jobs",
        headers={"Authorization": "Bearer token"},
        json={
            "source_filename": "video.mp4",
            "target_language": "Tamil",
            "input_url": "http://example/input.mp4",
            "options": {"subtitle_burn": True, "subtitle_format": "srt", "lip_sync": False, "voice_dubbing": True},
        },
    )
    assert response.status_code == 200
    assert called["sent"] is True


def test_get_download_url(authorized_client, fake_user, monkeypatch):
    from app.routers import jobs as jobs_router
    from app.database import get_db

    job = _sample_job(fake_user.id)
    db = FakeDb(job)

    async def _override_db():
        yield db

    monkeypatch.setattr(jobs_router.storage_service, "object_key_from_url", lambda _url: "outputs/j1/final.mp4")
    monkeypatch.setattr(jobs_router.storage_service, "get_presigned_get_url", lambda _key, **_kwargs: "https://signed.local/download")
    app.dependency_overrides[get_db] = _override_db

    response = authorized_client.get(f"/api/v1/jobs/{job.id}/download", headers={"Authorization": "Bearer token"})
    assert response.status_code == 200
    assert response.json()["url"] == "https://signed.local/download"


def test_retry_failed_job_enqueues_pipeline(authorized_client, fake_user, monkeypatch):
    from app.routers import jobs as jobs_router
    from app.database import get_db
    from app.models.job import JobStatus

    job = _sample_job(fake_user.id)
    job.status = JobStatus.failed
    job.error_message = "Translation produced no usable text"
    db = FakeDb(job)
    called = {"sent": False}

    async def _override_db():
        yield db

    def _send_task(_name, kwargs):
        called["sent"] = True
        assert kwargs["job_id"] == str(job.id)
        assert kwargs["video_url"] == job.input_url

    monkeypatch.setattr(jobs_router.celery_app, "send_task", _send_task)
    app.dependency_overrides[get_db] = _override_db

    response = authorized_client.post(f"/api/v1/jobs/{job.id}/retry", headers={"Authorization": "Bearer token"})
    assert response.status_code == 200
    assert called["sent"] is True
    assert job.status == JobStatus.queued
    assert job.error_message is None


def test_retry_rejects_completed_job(authorized_client, fake_user):
    from app.database import get_db
    from app.models.job import JobStatus

    job = _sample_job(fake_user.id)
    job.status = JobStatus.completed
    db = FakeDb(job)

    async def _override_db():
        yield db

    app.dependency_overrides[get_db] = _override_db
    response = authorized_client.post(f"/api/v1/jobs/{job.id}/retry", headers={"Authorization": "Bearer token"})
    assert response.status_code == 409


def test_cancel_processing_job(authorized_client, fake_user):
    from app.database import get_db
    from app.models.job import JobStatus
    from app.services.job_service import CANCELLED_MESSAGE

    job = _sample_job(fake_user.id)
    job.status = JobStatus.processing
    db = FakeDb(job)

    async def _override_db():
        yield db

    app.dependency_overrides[get_db] = _override_db
    response = authorized_client.post(f"/api/v1/jobs/{job.id}/cancel", headers={"Authorization": "Bearer token"})
    assert response.status_code == 200
    assert job.status == JobStatus.failed
    assert job.error_message == CANCELLED_MESSAGE
