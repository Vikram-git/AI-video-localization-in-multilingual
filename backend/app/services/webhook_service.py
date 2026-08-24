from __future__ import annotations

import hmac
import json
from hashlib import sha256

import httpx
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.account import WebhookEndpoint
from app.models.job import Job


def _sign(secret: str, body: bytes) -> str:
    return hmac.new(secret.encode("utf-8"), body, sha256).hexdigest()


async def dispatch_job_event(session: AsyncSession, job: Job, event: str) -> None:
    result = await session.execute(
        select(WebhookEndpoint).where(
            WebhookEndpoint.user_id == job.user_id,
            WebhookEndpoint.active.is_(True),
        )
    )
    endpoints = list(result.scalars().all())
    if not endpoints:
        return
    payload = {
        "event": event,
        "job_id": str(job.id),
        "status": job.status.value if hasattr(job.status, "value") else str(job.status),
        "target_language": job.target_language,
        "output_url": job.output_url,
        "srt_url": job.srt_url,
        "vtt_url": job.vtt_url,
        "error_message": job.error_message,
    }
    body = json.dumps(payload, default=str).encode("utf-8")
    async with httpx.AsyncClient(timeout=8.0) as client:
        for endpoint in endpoints:
            allowed = {item.strip() for item in (endpoint.events or "").split(",") if item.strip()}
            if allowed and event not in allowed:
                continue
            try:
                await client.post(
                    endpoint.url,
                    content=body,
                    headers={
                        "Content-Type": "application/json",
                        "X-VoiceVersa-Event": event,
                        "X-VoiceVersa-Signature": _sign(endpoint.secret, body),
                    },
                )
            except Exception:
                continue
