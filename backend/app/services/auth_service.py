from datetime import datetime, timedelta, timezone
from typing import Any
import hashlib
import secrets
import uuid

from jose import jwt
from passlib.context import CryptContext
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import get_settings
from app.models.account import RefreshToken
from app.models.user import User

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")
settings = get_settings()


def hash_password(password: str) -> str:
    return pwd_context.hash(password)


def verify_password(password: str, password_hash: str) -> bool:
    return pwd_context.verify(password, password_hash)


def create_access_token(subject: str) -> str:
    expire = datetime.now(timezone.utc) + timedelta(minutes=settings.jwt_expire_minutes)
    payload: dict[str, Any] = {"sub": subject, "exp": expire, "typ": "access"}
    return jwt.encode(payload, settings.jwt_secret, algorithm="HS256")


def create_call_token(participant_id: str, room_id: str) -> str:
    expire = datetime.now(timezone.utc) + timedelta(hours=4)
    payload: dict[str, Any] = {
        "sub": participant_id,
        "room_id": room_id,
        "exp": expire,
        "typ": "call",
    }
    return jwt.encode(payload, settings.jwt_secret, algorithm="HS256")


def hash_refresh_token(raw: str) -> str:
    return hashlib.sha256(raw.encode("utf-8")).hexdigest()


async def issue_refresh_token(session: AsyncSession, user_id: uuid.UUID) -> str:
    raw = secrets.token_urlsafe(48)
    record = RefreshToken(
        user_id=user_id,
        token_hash=hash_refresh_token(raw),
        expires_at=datetime.now(timezone.utc) + timedelta(days=settings.jwt_refresh_expire_days),
    )
    session.add(record)
    await session.commit()
    return raw


async def rotate_refresh_token(session: AsyncSession, raw_token: str) -> tuple[User, str] | None:
    token_hash = hash_refresh_token(raw_token)
    result = await session.execute(select(RefreshToken).where(RefreshToken.token_hash == token_hash))
    record = result.scalar_one_or_none()
    now = datetime.now(timezone.utc)
    if not record or record.revoked_at is not None or record.expires_at <= now:
        return None
    user = await session.get(User, record.user_id)
    if not user or user.deleted_at is not None:
        return None
    record.revoked_at = now
    new_raw = secrets.token_urlsafe(48)
    session.add(
        RefreshToken(
            user_id=user.id,
            token_hash=hash_refresh_token(new_raw),
            expires_at=now + timedelta(days=settings.jwt_refresh_expire_days),
        )
    )
    await session.commit()
    return user, new_raw


async def revoke_refresh_token(session: AsyncSession, raw_token: str) -> None:
    token_hash = hash_refresh_token(raw_token)
    result = await session.execute(select(RefreshToken).where(RefreshToken.token_hash == token_hash))
    record = result.scalar_one_or_none()
    if record and record.revoked_at is None:
        record.revoked_at = datetime.now(timezone.utc)
        await session.commit()


async def get_user_by_email(session: AsyncSession, email: str) -> User | None:
    result = await session.execute(select(User).where(User.email == email))
    return result.scalar_one_or_none()


async def get_user_by_google_sub(session: AsyncSession, google_sub: str) -> User | None:
    result = await session.execute(select(User).where(User.google_sub == google_sub))
    return result.scalar_one_or_none()
