from __future__ import annotations

import json

import httpx

from app.config import get_settings
from app.utils.language import to_deepl_code, to_google_translate_code

settings = get_settings()


class TranslationError(RuntimeError):
    pass


def licensed_provider_name() -> str | None:
    if settings.deepl_api_key:
        return "deepl"
    if settings.google_translate_api_key:
        return "google_cloud"
    if settings.openai_api_key:
        return "openai"
    return None


async def translate_licensed(client: httpx.AsyncClient, text: str, target_lang: str) -> str | None:
    if settings.deepl_api_key:
        return await _deepl(client, text, target_lang)
    if settings.google_translate_api_key:
        return await _google_cloud(client, text, target_lang)
    if settings.openai_api_key:
        return await _openai(client, text, target_lang)
    return None


async def _deepl(client: httpx.AsyncClient, text: str, target_lang: str) -> str:
    host = "api-free.deepl.com" if ":fx" in settings.deepl_api_key else "api.deepl.com"
    response = await client.post(
        f"https://{host}/v2/translate",
        headers={"Authorization": f"DeepL-Auth-Key {settings.deepl_api_key}"},
        data={"text": text, "target_lang": to_deepl_code(target_lang)},
        timeout=30.0,
    )
    response.raise_for_status()
    payload = response.json()
    translations = payload.get("translations") or []
    if not translations:
        raise TranslationError("DeepL returned no translations")
    return str(translations[0].get("text") or "").strip()


async def _google_cloud(client: httpx.AsyncClient, text: str, target_lang: str) -> str:
    response = await client.post(
        "https://translation.googleapis.com/language/translate/v2",
        params={"key": settings.google_translate_api_key},
        json={"q": text, "target": to_google_translate_code(target_lang), "format": "text"},
        timeout=30.0,
    )
    response.raise_for_status()
    data = response.json().get("data") or {}
    translations = data.get("translations") or []
    if not translations:
        raise TranslationError("Google Cloud Translation returned no translations")
    return str(translations[0].get("translatedText") or "").strip()


async def _openai(client: httpx.AsyncClient, text: str, target_lang: str) -> str:
    response = await client.post(
        "https://api.openai.com/v1/chat/completions",
        headers={"Authorization": f"Bearer {settings.openai_api_key}"},
        json={
            "model": settings.openai_translation_model,
            "temperature": 0.1,
            "messages": [
                {
                    "role": "system",
                    "content": (
                        "You are a professional audiovisual translator. Translate the user text into "
                        f"{target_lang}. Preserve names, brands, and placeholders like ⟪G0⟫ exactly. "
                        "Return only the translation."
                    ),
                },
                {"role": "user", "content": text},
            ],
        },
        timeout=45.0,
    )
    response.raise_for_status()
    payload = response.json()
    try:
        return str(payload["choices"][0]["message"]["content"]).strip()
    except (KeyError, IndexError, TypeError) as exc:
        raise TranslationError(f"OpenAI translation payload invalid: {json.dumps(payload)[:200]}") from exc
