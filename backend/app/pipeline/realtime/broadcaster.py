import asyncio
import uuid

from app.database import SessionLocal
from app.models.call import CallTranscript
from app.services.call_service import (
    get_participant_state,
    get_room_participant_ids,
    manager,
)


async def _save_transcript_entry(
    room_id: str, speaker_id: str, original_text: str, translated_text: str, target_lang: str, timestamp_ms: int
) -> None:
    async with SessionLocal() as session:
        entry = CallTranscript(
            room_id=uuid.UUID(room_id),
            speaker_id=uuid.UUID(speaker_id),
            original_text=original_text,
            translated_text=translated_text,
            target_lang=target_lang,
            timestamp_ms=timestamp_ms,
        )
        session.add(entry)
        await session.commit()


async def send_subtitle(
    room_id: str,
    speaker_id: str,
    display_name: str,
    original_text: str,
    translations: dict[str, str],
    source_lang: str,
    timestamp_ms: int,
    confidence: float,
) -> None:
    participant_ids = await get_room_participant_ids(room_id)
    for participant_id in participant_ids:
        state = await get_participant_state(room_id, participant_id)
        participant_lang = (state.get("subtitle_lang") or source_lang or "english").lower()
        translated = translations.get(participant_lang, original_text)
        await manager.send_to_participant(
            room_id,
            participant_id,
            {
                "type": "subtitle",
                "speaker_id": speaker_id,
                "display_name": display_name,
                "original_text": original_text,
                "translated_text": translated,
                "source_lang": source_lang,
                "target_lang": participant_lang,
                "timestamp_ms": timestamp_ms,
                "confidence": confidence,
            },
        )
        asyncio.create_task(
            _save_transcript_entry(room_id, speaker_id, original_text, translated, participant_lang, timestamp_ms)
        )
