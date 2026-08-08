import asyncio
import hashlib

import httpx

from app.config import get_settings
from app.services.call_service import get_participant_state, get_room_participant_ids, redis_client

settings = get_settings()


async def translate_one(text: str, target_lang: str) -> str:
    try:
        async with httpx.AsyncClient(timeout=settings.ollama_subtitle_timeout) as client:
            response = await client.post(
                f"{settings.ollama_url.rstrip('/')}/api/generate",
                json={
                    "model": settings.ollama_translation_model,
                    "system": (
                        "You are a real-time subtitle translator. Output ONLY translated text. "
                        "No explanations. Keep it concise and natural for subtitles."
                    ),
                    "prompt": f"Translate to {target_lang}:\n{text}",
                    "stream": False,
                    "options": {"temperature": 0, "num_predict": 150, "stop": ["\n"]},
                },
            )
            response.raise_for_status()
            data = response.json()
            return (data.get("response") or "").strip() or text
    except Exception:
        return f"[untranslated] {text}"


async def translate_for_room(text: str, source_lang: str, room_id: str, speaker_participant_id: str) -> dict[str, str]:
    participant_ids = await get_room_participant_ids(room_id)
    participant_langs: set[str] = set()
    for pid in participant_ids:
        state = await get_participant_state(room_id, pid)
        lang = (state.get("subtitle_lang") or source_lang or "english").lower()
        participant_langs.add(lang)

    if not participant_langs:
        return {}

    translations: dict[str, str] = {}
    uncached: list[str] = []

    for lang in participant_langs:
        cache_key = f"trans:{hashlib.md5(f'{text}:{lang}'.encode()).hexdigest()}"
        cached = await redis_client.get(cache_key)
        if cached:
            translations[lang] = cached
        else:
            uncached.append(lang)

    if uncached:
        results = await asyncio.gather(*[translate_one(text, lang) for lang in uncached], return_exceptions=False)
        for lang, translated in zip(uncached, results):
            translations[lang] = translated
            cache_key = f"trans:{hashlib.md5(f'{text}:{lang}'.encode()).hexdigest()}"
            await redis_client.setex(cache_key, settings.subtitle_cache_ttl, translated)

    return translations


async def warmup_ollama() -> None:
    await asyncio.gather(translate_one("hello", "tamil"), translate_one("hello", "french"))
