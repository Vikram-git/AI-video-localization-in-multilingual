import uuid

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.database import get_db
from app.deps import get_current_user
from app.models.account import Glossary, GlossaryEntry
from app.models.user import User
from app.schemas.job import GlossaryCreate, GlossaryRead
from app.utils.plans import get_plan

router = APIRouter(prefix="/glossaries", tags=["glossaries"])


@router.get("", response_model=list[GlossaryRead])
async def list_glossaries(db: AsyncSession = Depends(get_db), user: User = Depends(get_current_user)) -> list[Glossary]:
    result = await db.execute(
        select(Glossary).where(Glossary.user_id == user.id).options(selectinload(Glossary.entries)).order_by(Glossary.created_at.desc())
    )
    return list(result.scalars().all())


@router.post("", response_model=GlossaryRead)
async def create_glossary(
    payload: GlossaryCreate, db: AsyncSession = Depends(get_db), user: User = Depends(get_current_user)
) -> Glossary:
    if not get_plan(getattr(user, "plan", None)).glossary:
        raise HTTPException(
            status_code=status.HTTP_402_PAYMENT_REQUIRED,
            detail={"error": "Plan limit", "detail": "Glossaries require Creator or Team.", "code": "PLAN_FEATURE_LOCKED"},
        )
    glossary = Glossary(user_id=user.id, name=payload.name.strip() or "Brand glossary")
    for entry in payload.entries:
        target = entry.source_term if entry.do_not_translate else entry.target_term
        glossary.entries.append(
            GlossaryEntry(
                source_term=entry.source_term.strip(),
                target_term=target.strip(),
                do_not_translate=entry.do_not_translate,
            )
        )
    db.add(glossary)
    await db.commit()
    await db.refresh(glossary)
    result = await db.execute(select(Glossary).where(Glossary.id == glossary.id).options(selectinload(Glossary.entries)))
    return result.scalar_one()


@router.delete("/{glossary_id}")
async def delete_glossary(
    glossary_id: uuid.UUID, db: AsyncSession = Depends(get_db), user: User = Depends(get_current_user)
) -> dict:
    result = await db.execute(select(Glossary).where(Glossary.id == glossary_id, Glossary.user_id == user.id))
    glossary = result.scalar_one_or_none()
    if not glossary:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"error": "Not Found", "detail": "Glossary not found", "code": "GLOSSARY_NOT_FOUND"},
        )
    await db.delete(glossary)
    await db.commit()
    return {"ok": True}
