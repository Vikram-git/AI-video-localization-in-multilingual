import asyncio
import hashlib
import json
import random
import re

import httpx
import redis

from app.config import get_settings
from app.utils.language import normalize_lang_code

settings = get_settings()
redis_client = redis.Redis.from_url(settings.redis_url, decode_responses=True)

_GOOGLE_TRANSLATE_URL = "https://translate.googleapis.com/translate_a/single"
_BROWSER_USER_AGENT = (
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) "
    "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36"
)

_NOISE_PATTERNS = [
    re.compile(r"^\s*translation\s*[:\-]", re.IGNORECASE),
    re.compile(r"^\s*\(?\s*note\s*[:\-]", re.IGNORECASE),
    re.compile(r"translated\s+by", re.IGNORECASE),
    re.compile(r"\bmastral\b", re.IGNORECASE),
    re.compile(r"\bmistral\b", re.IGNORECASE),
    re.compile(r"\bmicrosoft\b", re.IGNORECASE),
    re.compile(r"\bgoogle\s+translate\b", re.IGNORECASE),
    re.compile(r"\boriginal\s+sentence", re.IGNORECASE),
    re.compile(r"\bin\s+the\s+original\b", re.IGNORECASE),
    re.compile(r"machine\s+translation", re.IGNORECASE),
]

# Unicode ranges for the dominant script(s) of each non-Latin target language.
# Latin-script languages (en/fr/es/de/it/pt/nl/...) intentionally have no entry
# so the script-ratio gates are skipped for them.
_SCRIPT_RANGES: dict[str, str] = {
    "ta": r"\u0B80-\u0BFF",
    "hi": r"\u0900-\u097F",
    "mr": r"\u0900-\u097F",
    "bn": r"\u0980-\u09FF",
    "te": r"\u0C00-\u0C7F",
    "ml": r"\u0D00-\u0D7F",
    "kn": r"\u0C80-\u0CFF",
    "gu": r"\u0A80-\u0AFF",
    "ur": r"\u0600-\u06FF",
    "ar": r"\u0600-\u06FF",
    "th": r"\u0E00-\u0E7F",
    "ja": r"\u3040-\u30FF\u4E00-\u9FFF",
    "ko": r"\uAC00-\uD7AF",
    "zh": r"\u4E00-\u9FFF",
    "ru": r"\u0400-\u04FF",
    "uk": r"\u0400-\u04FF",
}


def _target_script_pattern(lang_code: str) -> str | None:
    return _SCRIPT_RANGES.get(lang_code)


def _count_script_chars(text: str, script_range: str) -> int:
    return len(re.findall(f"[{script_range}]", text))


def _count_latin_chars(text: str) -> int:
    return len(re.findall(r"[A-Za-z]", text))


def _cache_key(text: str, target_lang: str) -> str:
    digest = hashlib.sha256(f"{text}:{target_lang}".encode("utf-8")).hexdigest()
    return f"translation:{digest}"


def _strip_noise_lines(text: str, target_lang_code: str) -> str:
    if not text:
        return ""
    script_range = _target_script_pattern(target_lang_code)
    cleaned_lines: list[str] = []
    for raw_line in text.splitlines():
        line = raw_line.strip().strip("\"'`")
        if not line:
            continue
        if any(pattern.search(line) for pattern in _NOISE_PATTERNS):
            continue
        if script_range is not None:
            latin_letters = _count_latin_chars(line)
            target_letters = _count_script_chars(line, script_range)
            total_letters = latin_letters + target_letters
            if total_letters > 0 and (latin_letters / total_letters) > 0.4:
                continue
        cleaned_lines.append(line)
    return " ".join(cleaned_lines).strip()


def _clean_translated_text(text: str, target_lang: str) -> str:
    target_lang_code = normalize_lang_code(target_lang)
    cleaned = (text or "").strip().strip("\"'`")
    cleaned = re.sub(r"^\s*translation\s*[:\-]\s*", "", cleaned, flags=re.IGNORECASE)
    cleaned = _strip_noise_lines(cleaned, target_lang_code)
    cleaned = re.sub(r"\s+", " ", cleaned).strip()
    return cleaned


def _is_valid_translation(text: str, target_lang: str) -> bool:
    if not text or not text.strip():
        return False
    lang_code = normalize_lang_code(target_lang)

    script_range = _target_script_pattern(lang_code)
    # Meta / watermark phrases are common in model output for non-Latin targets.
    # For Latin targets (e.g. en), do not reject whole sentences that mention "Microsoft"
    # or "Google" in legitimate speech — that caused ta→en jobs to fail with empty errors.
    if script_range is not None and any(pattern.search(text) for pattern in _NOISE_PATTERNS):
        return False

    if script_range is not None:
        target_chars = _count_script_chars(text, script_range)
        latin_chars = _count_latin_chars(text)
        total_letters = target_chars + latin_chars
        if total_letters < 2:
            return False
        return (target_chars / total_letters) >= 0.6
    return True


def _parse_google_translate_response(payload: object) -> str:
    if not isinstance(payload, list) or not payload:
        return ""
    chunks = payload[0]
    if not isinstance(chunks, list):
        return ""
    parts: list[str] = []
    for chunk in chunks:
        if isinstance(chunk, list) and chunk and isinstance(chunk[0], str):
            parts.append(chunk[0])
    text = "".join(parts).strip()
    if text:
        return text
    # Rare alternate shapes (API / client variants)
    for item in payload:
        if isinstance(item, list):
            for sub in item:
                if isinstance(sub, str) and sub.strip():
                    return sub.strip()
                if isinstance(sub, list) and sub and isinstance(sub[0], str) and sub[0].strip():
                    return sub[0].strip()
    return ""


async def _google_translate(client: httpx.AsyncClient, text: str, target_lang_code: str) -> str:
    response = await client.get(
        _GOOGLE_TRANSLATE_URL,
        params={
            "client": "gtx",
            "sl": "auto",
            "tl": target_lang_code,
            "dt": "t",
            "q": text,
        },
        headers={"User-Agent": _BROWSER_USER_AGENT, "Accept": "application/json"},
        timeout=45.0,
    )
    response.raise_for_status()
    try:
        payload = response.json()
    except (json.JSONDecodeError, ValueError) as exc:
        raise httpx.RemoteProtocolError(f"invalid JSON from translate API: {exc}") from exc
    return _parse_google_translate_response(payload)


async def _translate_segment(client: httpx.AsyncClient, segment: dict, target_lang: str) -> dict:
    target_lang_code = normalize_lang_code(target_lang)
    source_text = (segment.get("text") or "").strip()
    if not source_text:
        return {**segment, "translated": ""}

    key = _cache_key(source_text, target_lang_code)
    cached = redis_client.get(key)
    if cached:
        return {**segment, "translated": cached}

    translated = ""
    last_error: Exception | None = None
    for attempt in range(1, 4):
        try:
            raw = await _google_translate(client, source_text, target_lang_code)
            translated = _clean_translated_text(raw, target_lang)
            if _is_valid_translation(translated, target_lang):
                break
            last_error = RuntimeError(f"Invalid translation output: {translated!r}")
        except (
            httpx.ReadTimeout,
            httpx.ConnectError,
            httpx.RemoteProtocolError,
            httpx.HTTPError,
            json.JSONDecodeError,
            ValueError,
        ) as exc:
            last_error = exc
        if attempt < 3:
            await asyncio.sleep(0.6 * attempt + random.uniform(0, 0.3))

    if not _is_valid_translation(translated, target_lang):
        detail = "no valid output"
        if last_error is not None:
            detail = str(last_error).strip() or f"{type(last_error).__name__}"
        raise RuntimeError(
            f"Translation failed for target language '{target_lang_code}': {detail} "
            f"(last output preview: {translated[:120]!r})"
        )

    redis_client.setex(key, 60 * 60 * 24, translated)
    return {**segment, "translated": translated}


async def translate_all(segments: list[dict], target_lang: str) -> list[dict]:
    semaphore = asyncio.Semaphore(4)

    async def limited_translate(client: httpx.AsyncClient, segment: dict) -> dict:
        async with semaphore:
            return await _translate_segment(client, segment, target_lang)

    async with httpx.AsyncClient() as client:
        tasks = [limited_translate(client, segment) for segment in segments]
        return await asyncio.gather(*tasks)
