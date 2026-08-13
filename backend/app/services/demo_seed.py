"""Ensure a permanent demo account exists for local development and demos."""

from sqlalchemy.ext.asyncio import AsyncSession

from app.models.user import User
from app.services.auth_service import get_user_by_email, hash_password, verify_password

DEMO_EMAIL = "demo@voxshift.app"
DEMO_PASSWORD = "demo1234"
DEMO_NAME = "Demo User"


async def ensure_demo_user(session: AsyncSession) -> User:
    user = await get_user_by_email(session, DEMO_EMAIL)
    if user is None:
        user = User(
            email=DEMO_EMAIL,
            password_hash=hash_password(DEMO_PASSWORD),
            name=DEMO_NAME,
        )
        session.add(user)
        await session.commit()
        await session.refresh(user)
        return user

    # Keep password/name in sync so Auto-fill demo always works.
    changed = False
    if not verify_password(DEMO_PASSWORD, user.password_hash):
        user.password_hash = hash_password(DEMO_PASSWORD)
        changed = True
    if user.name != DEMO_NAME:
        user.name = DEMO_NAME
        changed = True
    if changed:
        await session.commit()
        await session.refresh(user)
    return user
