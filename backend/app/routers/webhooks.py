import secrets
import uuid

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.deps import get_current_user
from app.models.account import WebhookEndpoint
from app.models.user import User
from app.schemas.job import WebhookCreate, WebhookRead
from app.utils.plans import get_plan

router = APIRouter(prefix="/webhooks", tags=["webhooks"])


def _to_read(item: WebhookEndpoint, include_secret: bool = False) -> WebhookRead:
    return WebhookRead(
        id=item.id,
        url=item.url,
        events=[part.strip() for part in (item.events or "").split(",") if part.strip()],
        active=item.active,
        secret=item.secret if include_secret else None,
        created_at=item.created_at,
    )


@router.get("", response_model=list[WebhookRead])
async def list_webhooks(db: AsyncSession = Depends(get_db), user: User = Depends(get_current_user)) -> list[WebhookRead]:
    result = await db.execute(
        select(WebhookEndpoint).where(WebhookEndpoint.user_id == user.id).order_by(WebhookEndpoint.created_at.desc())
    )
    return [_to_read(item) for item in result.scalars().all()]


@router.post("", response_model=WebhookRead)
async def create_webhook(
    payload: WebhookCreate, db: AsyncSession = Depends(get_db), user: User = Depends(get_current_user)
) -> WebhookRead:
    plan = get_plan(getattr(user, "plan", None))
    if not plan.webhooks:
        raise HTTPException(
            status_code=status.HTTP_402_PAYMENT_REQUIRED,
            detail={"error": "Plan limit", "detail": "Webhooks require Creator or Team.", "code": "PLAN_FEATURE_LOCKED"},
        )
    result = await db.execute(select(WebhookEndpoint).where(WebhookEndpoint.user_id == user.id))
    existing = list(result.scalars().all())
    if len(existing) >= plan.max_webhooks:
        raise HTTPException(
            status_code=status.HTTP_402_PAYMENT_REQUIRED,
            detail={"error": "Plan limit", "detail": "Webhook limit reached for this plan.", "code": "PLAN_WEBHOOK_LIMIT"},
        )
    item = WebhookEndpoint(
        user_id=user.id,
        url=str(payload.url),
        secret=secrets.token_urlsafe(24),
        events=",".join(payload.events) or "job.completed,job.failed",
    )
    db.add(item)
    await db.commit()
    await db.refresh(item)
    return _to_read(item, include_secret=True)


@router.delete("/{webhook_id}")
async def delete_webhook(
    webhook_id: uuid.UUID, db: AsyncSession = Depends(get_db), user: User = Depends(get_current_user)
) -> dict:
    result = await db.execute(select(WebhookEndpoint).where(WebhookEndpoint.id == webhook_id, WebhookEndpoint.user_id == user.id))
    item = result.scalar_one_or_none()
    if not item:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"error": "Not Found", "detail": "Webhook not found", "code": "WEBHOOK_NOT_FOUND"},
        )
    await db.delete(item)
    await db.commit()
    return {"ok": True}
