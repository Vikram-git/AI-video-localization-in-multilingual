from __future__ import annotations

import hashlib
import json
import shutil
import uuid
from pathlib import Path
from urllib.parse import urlparse

import boto3
from boto3.exceptions import S3UploadFailedError
from botocore.client import Config
from botocore.exceptions import BotoCoreError, ClientError

from app.config import get_settings
from app.utils.signing import with_media_signature

settings = get_settings()


class StorageService:
    def __init__(self) -> None:
        self.bucket = settings.minio_bucket
        self.endpoint = f"http://{settings.minio_endpoint}"
        self.local_endpoint = "http://localhost:8000"
        self.local_root = Path(settings.temp_dir) / "storage"
        self.local_multipart_root = self.local_root / "multipart"
        self.local_files_root = self.local_root / "files"
        self.local_multipart_root.mkdir(parents=True, exist_ok=True)
        self.local_files_root.mkdir(parents=True, exist_ok=True)
        self.client = boto3.client(
            "s3",
            endpoint_url=self.endpoint,
            aws_access_key_id=settings.minio_access_key,
            aws_secret_access_key=settings.minio_secret_key,
            config=Config(signature_version="s3v4"),
            region_name="us-east-1",
        )
        self.ensure_bucket()

    def ensure_bucket(self) -> None:
        """Create the configured MinIO/S3 bucket if it is missing and allow public reads."""
        try:
            self.client.head_bucket(Bucket=self.bucket)
        except ClientError:
            try:
                self.client.create_bucket(Bucket=self.bucket)
            except (ClientError, BotoCoreError):
                # MinIO may be down; local fallback still works for uploads/downloads.
                return
        except BotoCoreError:
            return

        if not settings.allow_public_object_reads:
            return

        # Local/dev convenience: allow anonymous GetObject so players/download links work.
        policy = {
            "Version": "2012-10-17",
            "Statement": [
                {
                    "Effect": "Allow",
                    "Principal": {"AWS": ["*"]},
                    "Action": ["s3:GetObject"],
                    "Resource": [f"arn:aws:s3:::{self.bucket}/*"],
                }
            ],
        }
        try:
            self.client.put_bucket_policy(Bucket=self.bucket, Policy=json.dumps(policy))
        except (ClientError, BotoCoreError):
            pass

    @staticmethod
    def _is_local_upload(upload_id: str) -> bool:
        return upload_id.startswith("local-")

    def _local_upload_dir(self, upload_id: str) -> Path:
        return self.local_multipart_root / upload_id

    def _local_meta_path(self, upload_id: str) -> Path:
        return self._local_upload_dir(upload_id) / "meta.json"

    def _write_local_meta(self, upload_id: str, key: str, content_type: str) -> None:
        upload_dir = self._local_upload_dir(upload_id)
        upload_dir.mkdir(parents=True, exist_ok=True)
        self._local_meta_path(upload_id).write_text(json.dumps({"key": key, "content_type": content_type}))

    def _read_local_meta(self, upload_id: str) -> dict[str, str]:
        meta_path = self._local_meta_path(upload_id)
        if not meta_path.exists():
            raise ValueError("Local multipart upload metadata not found")
        return json.loads(meta_path.read_text())

    def write_local_part(self, upload_id: str, part_number: int, content: bytes) -> str:
        upload_dir = self._local_upload_dir(upload_id)
        upload_dir.mkdir(parents=True, exist_ok=True)
        part_path = upload_dir / f"part-{part_number:06d}.bin"
        part_path.write_bytes(content)
        return hashlib.md5(content).hexdigest()

    def local_file_path(self, key: str) -> Path:
        return self.local_files_root / key

    def _save_local_file(self, local_path: str, key: str) -> str:
        target = self.local_file_path(key)
        target.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(local_path, target)
        return self.public_url(key)

    def get_presigned_put_url(self, key: str, expires_seconds: int = 3600) -> str:
        return self.client.generate_presigned_url(
            "put_object",
            Params={"Bucket": self.bucket, "Key": key},
            ExpiresIn=expires_seconds,
        )

    def get_presigned_get_url(self, key: str, expires_seconds: int | None = None) -> str:
        ttl = expires_seconds or settings.signed_url_ttl_seconds
        if self.local_file_path(key).exists():
            return with_media_signature(f"{settings.api_prefix}/upload/local-file/{key}", key)
        return self.client.generate_presigned_url(
            "get_object",
            Params={"Bucket": self.bucket, "Key": key},
            ExpiresIn=ttl,
        )

    def create_multipart_upload(self, key: str, content_type: str) -> str:
        # Browser chunk uploads always go through the API (local multipart).
        # Presigned MinIO URLs use localhost:9000 and break under Dev Tunnels / remote clients.
        upload_id = f"local-{uuid.uuid4()}"
        self._write_local_meta(upload_id, key, content_type)
        return upload_id

    def get_presigned_upload_part_url(self, key: str, upload_id: str, part_number: int, expires_seconds: int = 3600) -> str:
        if self._is_local_upload(upload_id):
            # Relative path so Vite / Dev Tunnel same-origin proxy works.
            return f"{settings.api_prefix}/upload/local-part/{upload_id}/{part_number}"
        return self.client.generate_presigned_url(
            "upload_part",
            Params={
                "Bucket": self.bucket,
                "Key": key,
                "UploadId": upload_id,
                "PartNumber": part_number,
            },
            ExpiresIn=expires_seconds,
        )

    def complete_multipart_upload(self, key: str, upload_id: str, parts: list[dict[str, str | int]]) -> None:
        if self._is_local_upload(upload_id):
            upload_dir = self._local_upload_dir(upload_id)
            target_path = self.local_file_path(key)
            target_path.parent.mkdir(parents=True, exist_ok=True)
            sorted_parts = sorted(parts, key=lambda part: int(part["part_number"]))
            with target_path.open("wb") as target:
                for part in sorted_parts:
                    part_path = upload_dir / f"part-{int(part['part_number']):06d}.bin"
                    if not part_path.exists():
                        raise ValueError(f"Missing uploaded chunk for part {part['part_number']}")
                    target.write(part_path.read_bytes())
            return

        self.client.complete_multipart_upload(
            Bucket=self.bucket,
            Key=key,
            UploadId=upload_id,
            MultipartUpload={
                "Parts": sorted(
                    [{"PartNumber": int(part["part_number"]), "ETag": str(part["etag"])} for part in parts],
                    key=lambda p: p["PartNumber"],
                )
            },
        )

    def abort_multipart_upload(self, key: str, upload_id: str) -> None:
        if self._is_local_upload(upload_id):
            upload_dir = self._local_upload_dir(upload_id)
            if upload_dir.exists():
                for file_path in upload_dir.glob("*"):
                    file_path.unlink(missing_ok=True)
                upload_dir.rmdir()
            return
        self.client.abort_multipart_upload(Bucket=self.bucket, Key=key, UploadId=upload_id)

    def object_key_from_url(self, url: str) -> str:
        parsed = urlparse(url if "://" in url else f"http://local{url}")
        path = parsed.path
        for prefix in (
            f"{settings.api_prefix}/upload/local-file/",
            f"{settings.api_prefix}/upload/object/",
            "/upload/local-file/",
            "/upload/object/",
        ):
            if prefix in path:
                return path.split(prefix, 1)[1]
        return path.removeprefix(f"/{self.bucket}/").lstrip("/")

    def public_url(self, key: str) -> str:
        # Always serve through the API so browsers (and Dev Tunnels) never hit private MinIO URLs.
        if (self.local_files_root / key).exists():
            path = f"{settings.api_prefix}/upload/local-file/{key}"
        else:
            path = f"{settings.api_prefix}/upload/object/{key}"
        return with_media_signature(path, key)

    def accessible_url(self, stored_url: str | None) -> str | None:
        if not stored_url:
            return None
    def accessible_url(self, stored_url: str | None) -> str | None:
        if not stored_url:
            return None
        key = self.object_key_from_url(stored_url)
        if not key:
            return stored_url
        return self.public_url(key)

    def open_object(self, key: str):
        """Return a readable file-like object for a stored key (local disk or MinIO)."""
        local_path = self.local_file_path(key)
        if local_path.exists():
            return local_path.open("rb")
        return self.client.get_object(Bucket=self.bucket, Key=key)["Body"]

    def upload_file(self, local_path: str, key: str) -> str:
        try:
            self.ensure_bucket()
            self.client.upload_file(local_path, self.bucket, key)
            return self.public_url(key)
        except (ClientError, BotoCoreError, S3UploadFailedError, OSError):
            # Fall back to local file storage when MinIO/R2 is unstable.
            return self._save_local_file(local_path, key)


storage_service = StorageService()
