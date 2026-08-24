import uuid
from datetime import datetime
from typing import Any

from pydantic import BaseModel, EmailStr, Field

from app.utils.plans import get_plan


class UserRegister(BaseModel):
    email: EmailStr
    password: str
    name: str | None = None
    locale: str = "en"
    accepted_terms: bool = False


class UserLogin(BaseModel):
    email: EmailStr
    password: str


class UserRead(BaseModel):
    id: uuid.UUID
    email: EmailStr
    name: str | None = None
    plan: str = "free"
    locale: str = "en"
    region: str | None = None
    email_verified: bool = False
    minutes_used_month: float = 0
    minutes_quota: float = 3
    minutes_remaining: float = 3
    do_not_train: bool = True
    created_at: datetime

    model_config = {"from_attributes": True}

    @classmethod
    def from_user(cls, user: Any) -> "UserRead":
        plan = get_plan(getattr(user, "plan", None))
        used = float(getattr(user, "minutes_used_month", 0) or 0)
        return cls(
            id=user.id,
            email=user.email,
            name=getattr(user, "name", None),
            plan=plan.id,
            locale=getattr(user, "locale", None) or "en",
            region=getattr(user, "region", None),
            email_verified=bool(getattr(user, "email_verified", False)),
            minutes_used_month=used,
            minutes_quota=float(plan.monthly_minutes),
            minutes_remaining=max(plan.monthly_minutes - used, 0),
            do_not_train=bool(getattr(user, "do_not_train", True)),
            created_at=user.created_at,
        )


class UserUpdate(BaseModel):
    name: str | None = None
    locale: str | None = None
    region: str | None = None
    do_not_train: bool | None = None


class AuthResponse(BaseModel):
    access_token: str
    refresh_token: str | None = None
    token_type: str = "bearer"
    user: UserRead


class RefreshRequest(BaseModel):
    refresh_token: str


class GoogleSsoRequest(BaseModel):
    id_token: str
