import uuid
from datetime import datetime

from sqlalchemy import Boolean, DateTime, Float, Integer, String, func
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base


class User(Base):
    __tablename__ = "users"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    email: Mapped[str] = mapped_column(String(255), unique=True, index=True, nullable=False)
    password_hash: Mapped[str] = mapped_column(String(255), nullable=False)
    name: Mapped[str | None] = mapped_column(String(255), nullable=True)
    plan: Mapped[str] = mapped_column(String(32), nullable=False, default="free", server_default="free")
    locale: Mapped[str] = mapped_column(String(16), nullable=False, default="en", server_default="en")
    region: Mapped[str | None] = mapped_column(String(8), nullable=True)
    email_verified: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False, server_default="false")
    google_sub: Mapped[str | None] = mapped_column(String(255), unique=True, nullable=True)
    minutes_used_month: Mapped[float] = mapped_column(Float, nullable=False, default=0.0, server_default="0")
    usage_period_start: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    do_not_train: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True, server_default="true")
    deleted_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now(), nullable=False
    )

    jobs = relationship("Job", back_populates="user", cascade="all, delete")
    glossaries = relationship("Glossary", back_populates="user", cascade="all, delete")
    webhooks = relationship("WebhookEndpoint", back_populates="user", cascade="all, delete")
    refresh_tokens = relationship("RefreshToken", back_populates="user", cascade="all, delete")
