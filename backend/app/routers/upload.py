import uuid

from fastapi import APIRouter, Depends, HTTPException, Query, Request, Response, status
from fastapi.responses import FileResponse, StreamingResponse
from pydantic import BaseModel, Field

from app.config import get_settings
from app.deps import get_current_user
from app.models.user import User
from app.services.storage_service import storage_service
from app.utils.signing import verify_media_signature

router = APIRouter(prefix="/upload", tags=["upload"])
settings = get_settings()


class UploadInitRequest(BaseModel):
    filename: str
    content_type: str
    total_size: int = Field(gt=0)
    chunk_size: int = Field(default=5 * 1024 * 1024)


class UploadInitResponse(BaseModel):
    upload_id: str
    chunk_urls: list[str]
    object_key: str


class UploadChunkPart(BaseModel):
    part_number: int
    etag: str


class UploadChunkAck(BaseModel):
    part_number: int
    upload_id: str
    acknowledged: bool = True


class UploadCompleteRequest(BaseModel):
    upload_id: str
    object_key: str
    parts: list[UploadChunkPart]


class UploadCompleteResponse(BaseModel):
    file_url: str


@router.post("/init", response_model=UploadInitResponse)
async def init_upload(payload: UploadInitRequest, user: User = Depends(get_current_user)) -> UploadInitResponse:
    client_upload_id = str(uuid.uuid4())
    chunks = (payload.total_size + payload.chunk_size - 1) // payload.chunk_size
    object_key = f"uploads/{user.id}/{client_upload_id}/{payload.filename}"
    try:
        upload_id = storage_service.create_multipart_upload(object_key, payload.content_type)
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail={
                "error": "Storage Unavailable",
                "detail": f"Could not initialize upload: {exc}",
                "code": "STORAGE_INIT_FAILED",
            },
        ) from exc
    chunk_urls = [
        storage_service.get_presigned_upload_part_url(
            key=object_key,
            upload_id=upload_id,
            part_number=idx + 1,
            expires_seconds=3600,
        )
        for idx in range(chunks)
    ]
    return UploadInitResponse(upload_id=upload_id, chunk_urls=chunk_urls, object_key=object_key)


@router.put("/chunk", response_model=UploadChunkAck)
async def upload_chunk_ack(payload: UploadChunkAck, _: User = Depends(get_current_user)) -> UploadChunkAck:
    return payload


@router.post("/complete", response_model=UploadCompleteResponse)
async def complete_upload(payload: UploadCompleteRequest, _: User = Depends(get_current_user)) -> UploadCompleteResponse:
    if not payload.parts:
        return UploadCompleteResponse(file_url=storage_service.public_url(payload.object_key))
    storage_service.complete_multipart_upload(
        key=payload.object_key,
        upload_id=payload.upload_id,
        parts=[part.model_dump() for part in payload.parts],
    )
    return UploadCompleteResponse(file_url=storage_service.public_url(payload.object_key))


@router.put("/local-part/{upload_id}/{part_number}")
async def upload_local_part(upload_id: str, part_number: int, request: Request) -> Response:
    body = await request.body()
    etag = storage_service.write_local_part(upload_id, part_number, body)
    return Response(status_code=200, headers={"ETag": f'"{etag}"'})


@router.get("/local-file/{object_key:path}")
async def get_local_file(
    object_key: str,
    exp: str | None = Query(default=None),
    sig: str | None = Query(default=None),
) -> FileResponse:
    if not verify_media_signature(object_key, exp, sig):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail={"error": "Forbidden", "detail": "Media link expired or invalid", "code": "MEDIA_SIGNATURE_INVALID"},
        )
    file_path = storage_service.local_file_path(object_key)
    if not file_path.exists():
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"error": "Not Found", "detail": "File not found", "code": "FILE_NOT_FOUND"},
        )
    return FileResponse(path=file_path, filename=file_path.name)


@router.get("/object/{object_key:path}")
async def get_stored_object(
    object_key: str,
    exp: str | None = Query(default=None),
    sig: str | None = Query(default=None),
) -> StreamingResponse:
    """Stream a stored object from local disk or MinIO (tunnel/browser safe)."""
    if not verify_media_signature(object_key, exp, sig):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail={"error": "Forbidden", "detail": "Media link expired or invalid", "code": "MEDIA_SIGNATURE_INVALID"},
        )
    try:
        body = storage_service.open_object(object_key)
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"error": "Not Found", "detail": "File not found", "code": "FILE_NOT_FOUND"},
        ) from exc

    filename = object_key.rsplit("/", 1)[-1]
    media_type = "application/octet-stream"
    lower = filename.lower()
    if lower.endswith(".mp4"):
        media_type = "video/mp4"
    elif lower.endswith(".srt"):
        media_type = "application/x-subrip"
    elif lower.endswith(".vtt"):
        media_type = "text/vtt"

    def _iterfile():
        try:
            while True:
                chunk = body.read(1024 * 1024)
                if not chunk:
                    break
                yield chunk
        finally:
            close = getattr(body, "close", None)
            if callable(close):
                close()

    return StreamingResponse(
        _iterfile(),
        media_type=media_type,
        headers={"Content-Disposition": f'inline; filename="{filename}"'},
    )
