from collections.abc import AsyncGenerator

from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine
from sqlalchemy.orm import DeclarativeBase
from sqlalchemy.pool import NullPool

from app.config import get_settings

settings = get_settings()

# Celery tasks run their own event loops via asyncio.run(). Using NullPool avoids
# reusing asyncpg connections across different loops and prevents InterfaceError/
# "future attached to a different loop" issues during retries.
engine = create_async_engine(settings.database_url, echo=False, future=True, poolclass=NullPool)
SessionLocal = async_sessionmaker(bind=engine, expire_on_commit=False, class_=AsyncSession)


class Base(DeclarativeBase):
    pass


async def get_db() -> AsyncGenerator[AsyncSession, None]:
    async with SessionLocal() as session:
        yield session
