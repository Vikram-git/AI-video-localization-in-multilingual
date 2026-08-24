from __future__ import annotations

from datetime import datetime, timezone

from sqlalchemy.ext.asyncio import AsyncSession

from app.models.user import User
from app.utils.plans import get_plan


def _period_start(now: datetime) -> datetime:
    return datetime(now.year, now.month, 1, tzinfo=timezone.utc)


async def ensure_usage_period(session: AsyncSession, user: User) -> User:
    now = datetime.now(timezone.utc)
    start = _period_start(now)
    current = user.usage_period_start
    if current is None or current.year != start.year or current.month != start.month:
        user.usage_period_start = start
        user.minutes_used_month = 0.0
        await session.commit()
        await session.refresh(user)
    return user


def remaining_minutes(user: User) -> float:
    plan = get_plan(user.plan)
    return max(plan.monthly_minutes - float(user.minutes_used_month or 0), 0.0)


async def add_usage(session: AsyncSession, user: User, seconds: float) -> User:
    user = await ensure_usage_period(session, user)
    user.minutes_used_month = float(user.minutes_used_month or 0) + max(seconds, 0) / 60.0
    await session.commit()
    await session.refresh(user)
    return user
