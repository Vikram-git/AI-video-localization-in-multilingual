from datetime import datetime, timezone
import secrets

import httpx
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import get_settings
from app.database import get_db
from app.deps import get_current_user
from app.models.job import Job
from app.models.user import User
from app.schemas.user import (
    AuthResponse,
    GoogleSsoRequest,
    RefreshRequest,
    UserLogin,
    UserRead,
    UserRegister,
    UserUpdate,
)
from app.services.auth_service import (
    create_access_token,
    get_user_by_email,
    get_user_by_google_sub,
    hash_password,
    issue_refresh_token,
    revoke_refresh_token,
    rotate_refresh_token,
    verify_password,
)
from app.services.demo_seed import DEMO_EMAIL
from app.config import get_settings

router = APIRouter(prefix="/auth", tags=["auth"])
settings = get_settings()


def _auth_error(status_code: int, detail: str, code: str) -> HTTPException:
    return HTTPException(
        status_code=status_code,
        detail={"error": "Auth Error", "detail": detail, "code": code},
    )


async def _tokens_for(db: AsyncSession, user: User) -> AuthResponse:
    access = create_access_token(str(user.id))
    refresh = await issue_refresh_token(db, user.id)
    return AuthResponse(access_token=access, refresh_token=refresh, user=UserRead.from_user(user))


@router.post("/register", response_model=AuthResponse)
async def register(payload: UserRegister, db: AsyncSession = Depends(get_db)) -> AuthResponse:
    if settings.is_production and not payload.accepted_terms:
        raise _auth_error(status.HTTP_400_BAD_REQUEST, "You must accept the Terms of Service", "AUTH_TERMS_REQUIRED")
    existing = await get_user_by_email(db, payload.email)
    if existing:
        raise _auth_error(status.HTTP_400_BAD_REQUEST, "Email already registered", "AUTH_EMAIL_EXISTS")

    user = User(
        email=payload.email,
        password_hash=hash_password(payload.password),
        name=payload.name,
        locale=payload.locale or "en",
        plan=settings.default_plan,
        email_verified=False,
    )
    db.add(user)
    await db.commit()
    await db.refresh(user)
    return await _tokens_for(db, user)


@router.post("/login", response_model=AuthResponse)
async def login(payload: UserLogin, db: AsyncSession = Depends(get_db)) -> AuthResponse:
    if not settings.demo_enabled and payload.email.lower() == DEMO_EMAIL:
        raise _auth_error(status.HTTP_401_UNAUTHORIZED, "Demo login is disabled", "AUTH_DEMO_DISABLED")
    user = await get_user_by_email(db, payload.email)
    if not user or getattr(user, "deleted_at", None) is not None or not verify_password(payload.password, user.password_hash):
        raise _auth_error(status.HTTP_401_UNAUTHORIZED, "Invalid credentials", "AUTH_INVALID_CREDENTIALS")
    return await _tokens_for(db, user)


@router.post("/refresh", response_model=AuthResponse)
async def refresh(payload: RefreshRequest, db: AsyncSession = Depends(get_db)) -> AuthResponse:
    rotated = await rotate_refresh_token(db, payload.refresh_token)
    if not rotated:
        raise _auth_error(status.HTTP_401_UNAUTHORIZED, "Invalid refresh token", "AUTH_INVALID_REFRESH")
    user, new_refresh = rotated
    return AuthResponse(
        access_token=create_access_token(str(user.id)),
        refresh_token=new_refresh,
        user=UserRead.from_user(user),
    )


@router.post("/logout")
async def logout(payload: RefreshRequest, db: AsyncSession = Depends(get_db)) -> dict:
    await revoke_refresh_token(db, payload.refresh_token)
    return {"ok": True}


@router.get("/me", response_model=UserRead)
async def me(user: User = Depends(get_current_user)) -> UserRead:
    return UserRead.from_user(user)


@router.patch("/me", response_model=UserRead)
async def update_me(
    payload: UserUpdate,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
) -> UserRead:
    if payload.name is not None:
        user.name = payload.name
    if payload.locale is not None:
        user.locale = payload.locale
    if payload.region is not None:
        user.region = payload.region
    if payload.do_not_train is not None:
        user.do_not_train = payload.do_not_train
    await db.commit()
    await db.refresh(user)
    return UserRead.from_user(user)


@router.delete("/me")
async def delete_me(db: AsyncSession = Depends(get_db), user: User = Depends(get_current_user)) -> dict:
    user.deleted_at = datetime.now(timezone.utc)
    user.email = f"deleted+{user.id}@invalid.local"
    await db.commit()
    return {"ok": True}


@router.get("/export")
async def export_me(db: AsyncSession = Depends(get_db), user: User = Depends(get_current_user)) -> dict:
    result = await db.execute(select(Job).where(Job.user_id == user.id).order_by(Job.created_at.desc()))
    jobs = list(result.scalars().all())
    return {
        "user": UserRead.from_user(user).model_dump(mode="json"),
        "jobs": [
            {
                "id": str(job.id),
                "source_filename": job.source_filename,
                "target_language": job.target_language,
                "status": job.status.value if hasattr(job.status, "value") else str(job.status),
                "created_at": job.created_at.isoformat() if job.created_at else None,
                "duration_seconds": job.duration_seconds,
            }
            for job in jobs
        ],
        "retention_days": settings.retention_days,
        "do_not_train": user.do_not_train,
    }


@router.get("/sso/providers")
async def sso_providers() -> dict:
    return {"google": bool(settings.google_oauth_client_id), "apple": False}


@router.post("/sso/google", response_model=AuthResponse)
async def google_sso(payload: GoogleSsoRequest, db: AsyncSession = Depends(get_db)) -> AuthResponse:
    if not settings.google_oauth_client_id:
        raise _auth_error(status.HTTP_503_SERVICE_UNAVAILABLE, "Google sign-in is not configured", "AUTH_SSO_DISABLED")
    async with httpx.AsyncClient(timeout=10.0) as client:
        response = await client.get("https://oauth2.googleapis.com/tokeninfo", params={"id_token": payload.id_token})
    if response.status_code != 200:
        raise _auth_error(status.HTTP_401_UNAUTHORIZED, "Invalid Google token", "AUTH_SSO_INVALID")
    info = response.json()
    if info.get("aud") != settings.google_oauth_client_id:
        raise _auth_error(status.HTTP_401_UNAUTHORIZED, "Google token audience mismatch", "AUTH_SSO_AUDIENCE")
    sub = str(info.get("sub") or "")
    email = str(info.get("email") or "").lower()
    if not sub or not email:
        raise _auth_error(status.HTTP_401_UNAUTHORIZED, "Google token missing profile", "AUTH_SSO_PROFILE")

    user = await get_user_by_google_sub(db, sub) or await get_user_by_email(db, email)
    if user and user.deleted_at is not None:
        raise _auth_error(status.HTTP_401_UNAUTHORIZED, "Account is closed", "AUTH_ACCOUNT_DELETED")
    if user is None:
        user = User(
            email=email,
            password_hash=hash_password(secrets.token_urlsafe(24)),
            name=info.get("name"),
            google_sub=sub,
            email_verified=True,
            plan=settings.default_plan,
        )
        db.add(user)
        await db.commit()
        await db.refresh(user)
    elif not user.google_sub:
        user.google_sub = sub
        user.email_verified = True
        await db.commit()
        await db.refresh(user)
    return await _tokens_for(db, user)
