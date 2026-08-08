from app.main import app


def test_upload_init_returns_chunk_urls(authorized_client, fake_user, monkeypatch):
    from app.routers import upload as upload_router

    monkeypatch.setattr(upload_router.storage_service, "create_multipart_upload", lambda _key, _type: "upload-123")
    monkeypatch.setattr(
        upload_router.storage_service,
        "get_presigned_upload_part_url",
        lambda **kwargs: f"https://upload.local/part-{kwargs['part_number']}",
    )

    response = authorized_client.post(
        "/api/v1/upload/init",
        headers={"Authorization": "Bearer token"},
        json={
            "filename": "sample.mp4",
            "content_type": "video/mp4",
            "total_size": 12 * 1024 * 1024,
            "chunk_size": 5 * 1024 * 1024,
        },
    )
    assert response.status_code == 200
    payload = response.json()
    assert payload["upload_id"] == "upload-123"
    assert len(payload["chunk_urls"]) == 3


def test_upload_complete_calls_multipart_complete(authorized_client, monkeypatch):
    from app.routers import upload as upload_router

    called = {"completed": False}

    def _complete(*, key, upload_id, parts):
        called["completed"] = True
        assert key == "uploads/u1/file.mp4"
        assert upload_id == "upload-abc"
        assert parts == [{"part_number": 1, "etag": "etag1"}]

    monkeypatch.setattr(upload_router.storage_service, "complete_multipart_upload", _complete)
    monkeypatch.setattr(upload_router.storage_service, "public_url", lambda key: f"http://minio.local/{key}")

    response = authorized_client.post(
        "/api/v1/upload/complete",
        headers={"Authorization": "Bearer token"},
        json={
            "upload_id": "upload-abc",
            "object_key": "uploads/u1/file.mp4",
            "parts": [{"part_number": 1, "etag": "etag1"}],
        },
    )
    assert response.status_code == 200
    assert called["completed"] is True
    assert response.json()["file_url"] == "http://minio.local/uploads/u1/file.mp4"
