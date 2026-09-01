import asyncio
import hashlib
import json
import re
from collections.abc import Awaitable, Callable

import httpx
import redis

from app.config import get_settings
from app.pipeline.providers.opus_mt import opus_mt_available, translate_opus_mt
from app.pipeline.providers.translation import licensed_provider_name, translate_licensed
from app.utils.glossary import protect_terms, restore_terms
from app.utils.language import normalize_lang_code, to_google_translate_code

settings = get_settings()
redis_client = redis.Redis.from_url(settings.redis_url, decode_responses=True)

_GOOGLE_TRANSLATE_URL = "https://translate.googleapis.com/translate_a/single"
_BROWSER_USER_AGENT = (
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) "
    "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36"
)
_BATCH_SIZE = 8
_MAX_CONCURRENCY = 8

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

_MARKER_RE = re.compile(r"⟦(\d+)⟧")


def _target_script_pattern(lang_code: str) -> str | None:
    return _SCRIPT_RANGES.get(lang_code)


def _count_script_chars(text: str, script_range: str) -> int:
    return len(re.findall(f"[{script_range}]", text))


def _count_latin_chars(text: str) -> int:
    return len(re.findall(r"[A-Za-z]", text))


def _script_ratio(text: str, lang_code: str) -> float:
    script_range = _target_script_pattern(lang_code)
    if script_range is None:
        return 0.0
    target_chars = _count_script_chars(text, script_range)
    latin_chars = _count_latin_chars(text)
    total = target_chars + latin_chars
    if total == 0:
        return 0.0
    return target_chars / total


def _cache_key(text: str, target_lang: str, glossary_fingerprint: str = "") -> str:
    digest = hashlib.sha256(f"{text}:{target_lang}:{glossary_fingerprint}".encode("utf-8")).hexdigest()
    return f"translation:{digest}"


def _glossary_fingerprint(terms: list[tuple[str, str]] | None) -> str:
    if not terms:
        return ""
    blob = "|".join(f"{src}:{tgt}" for src, tgt in terms)
    return hashlib.sha256(blob.encode("utf-8")).hexdigest()[:16]


def _strip_noise_lines(text: str, target_lang_code: str) -> str:
    """Remove translator meta-lines; keep mixed ASR content instead of wiping it."""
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
            # Only drop pure-Latin meta lines. Keep mixed Whisper garbage so
            # Tamil/Hindi/etc. jobs do not collapse to empty strings.
            if total_letters > 0 and target_letters == 0 and latin_letters >= 8:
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
    if script_range is not None and any(pattern.search(text) for pattern in _NOISE_PATTERNS):
        return False

    if script_range is not None:
        target_chars = _count_script_chars(text, script_range)
        latin_chars = _count_latin_chars(text)
        total_letters = target_chars + latin_chars
        if total_letters < 2:
            return False
        # Soften slightly for ASR noise mixed into otherwise valid script text.
        return (target_chars / total_letters) >= 0.45
    return True


def _already_in_target_script(text: str, target_lang: str) -> bool:
    lang_code = normalize_lang_code(target_lang)
    if _target_script_pattern(lang_code) is None:
        return False
    return _script_ratio(text, lang_code) >= 0.7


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
    for item in payload:
        if isinstance(item, list):
            for sub in item:
                if isinstance(sub, str) and sub.strip():
                    return sub.strip()
                if isinstance(sub, list) and sub and isinstance(sub[0], str) and sub[0].strip():
                    return sub[0].strip()
    return ""


async def _google_translate(client: httpx.AsyncClient, text: str, target_lang_code: str) -> str:
    if not settings.unlicensed_translate_allowed and not licensed_provider_name():
        raise RuntimeError(
            "No licensed translation provider is configured. Set DEEPL_API_KEY or GOOGLE_TRANSLATE_API_KEY."
        )
    tl = to_google_translate_code(target_lang_code)
    # Prefer POST: long / unicode batches can break or empty-out on GET query strings.
    response = await client.post(
        _GOOGLE_TRANSLATE_URL,
        data={
            "client": "gtx",
            "sl": "auto",
            "tl": tl,
            "dt": "t",
            "q": text,
        },
        headers={
            "User-Agent": _BROWSER_USER_AGENT,
            "Accept": "application/json",
            "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8",
        },
        timeout=25.0,
    )
    response.raise_for_status()
    try:
        payload = response.json()
    except (json.JSONDecodeError, ValueError) as exc:
        raise httpx.RemoteProtocolError(f"invalid JSON from translate API: {exc}") from exc
    return _parse_google_translate_response(payload)


def _pack_batch(texts: list[str]) -> str:
    return "\n".join(f"⟦{i}⟧ {text}" for i, text in enumerate(texts))


def _unpack_batch(raw: str, expected: int) -> list[str] | None:
    matches = list(_MARKER_RE.finditer(raw))
    if not matches:
        return None
    by_idx: dict[int, str] = {}
    for i, match in enumerate(matches):
        start = match.end()
        end = matches[i + 1].start() if i + 1 < len(matches) else len(raw)
        try:
            idx = int(match.group(1))
        except ValueError:
            continue
        by_idx[idx] = raw[start:end].strip()
    if len(by_idx) != expected:
        return None
    return [by_idx.get(i, "").strip() for i in range(expected)]


async def _translate_one_text(
    client: httpx.AsyncClient,
    source_text: str,
    target_lang: str,
    glossary_terms: list[tuple[str, str]] | None = None,
    source_lang: str | None = None,
) -> str:
    source_text = (source_text or "").strip()
    if not source_text:
        return ""

    target_lang_code = normalize_lang_code(target_lang)
    protected, mapping = protect_terms(source_text, glossary_terms or [])
    work_text = protected or source_text

    # Same-script source (e.g. Tamil video → Tamil): skip the API.
    if _already_in_target_script(work_text, target_lang) and not mapping:
        return source_text

    fingerprint = _glossary_fingerprint(glossary_terms)
    key = _cache_key(work_text, target_lang_code, fingerprint)
    cached = redis_client.get(key)
    # Ignore stale/bad cache (e.g. English leftovers for Tamil/Hindi targets).
    if cached is not None and cached.strip() and _is_valid_translation(cached, target_lang):
        return restore_terms(cached, mapping)
    if cached is not None:
        try:
            redis_client.delete(key)
        except Exception:
            pass

    translated = ""
    last_error: Exception | None = None
    provider = settings.effective_translation_provider
    src_lang = source_lang or "en"

    for attempt in range(1, 4):
        try:
            raw = ""
            if provider in {"opus_mt", "auto"} and opus_mt_available(src_lang, target_lang_code):
                opus_result = await asyncio.to_thread(translate_opus_mt, work_text, src_lang, target_lang_code)
                if opus_result:
                    raw = opus_result
            if not raw and provider != "opus_mt":
                licensed = await translate_licensed(client, work_text, target_lang)
                raw = licensed if licensed else await _google_translate(client, work_text, target_lang_code)
            elif not raw and provider == "opus_mt":
                raise RuntimeError(f"OPUS-MT has no model for {src_lang}->{target_lang_code}")
            translated = _clean_translated_text(raw, target_lang)
            if _is_valid_translation(translated, target_lang):
                break
            # Keep imperfect raw if cleaning wiped mixed-script ASR noise.
            if not translated and raw.strip():
                translated = re.sub(r"\s+", " ", raw).strip()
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
            await asyncio.sleep(0.2 * attempt)

    if _is_valid_translation(translated, target_lang):
        redis_client.setex(key, 60 * 60 * 24, translated)
        return restore_terms(translated, mapping)

    # Do not cache invalid output. Prefer any non-empty result so the job can continue.
    if translated.strip():
        return restore_terms(translated, mapping)
    if last_error is not None and _script_ratio(source_text, target_lang_code) >= 0.35:
        return source_text
    return source_text if source_text else ""


async def _translate_batch(
    client: httpx.AsyncClient,
    texts: list[str],
    target_lang: str,
    glossary_terms: list[tuple[str, str]] | None = None,
    source_lang: str | None = None,
) -> list[str]:
    """Translate many short segments in one request when possible."""
    if licensed_provider_name() or glossary_terms or settings.effective_translation_provider == "opus_mt":
        return [
            await _translate_one_text(client, text, target_lang, glossary_terms, source_lang) for text in texts
        ]
    if len(texts) == 1:
        return [await _translate_one_text(client, texts[0], target_lang, glossary_terms)]

    target_lang_code = normalize_lang_code(target_lang)
    results: list[str | None] = [None] * len(texts)
    missing_idxs: list[int] = []

    for idx, text in enumerate(texts):
        if _already_in_target_script(text, target_lang):
            results[idx] = text
            continue
        cache_key = _cache_key(text, target_lang_code)
        cached = redis_client.get(cache_key)
        if cached is not None and cached.strip() and _is_valid_translation(cached, target_lang):
            results[idx] = cached
        else:
            if cached is not None:
                try:
                    redis_client.delete(cache_key)
                except Exception:
                    pass
            missing_idxs.append(idx)

    if not missing_idxs:
        return [r or "" for r in results]

    missing_texts = [texts[i] for i in missing_idxs]
    try:
        raw = await _google_translate(client, _pack_batch(missing_texts), target_lang_code)
        split = _unpack_batch(raw, len(missing_texts))
        if split is not None:
            for local_i, global_i in enumerate(missing_idxs):
                cleaned = _clean_translated_text(split[local_i], target_lang)
                if not _is_valid_translation(cleaned, target_lang):
                    cleaned = await _translate_one_text(client, texts[global_i], target_lang, glossary_terms, source_lang)
                else:
                    redis_client.setex(
                        _cache_key(texts[global_i], target_lang_code),
                        60 * 60 * 24,
                        cleaned,
                    )
                results[global_i] = cleaned
            return [r or "" for r in results]
    except Exception:
        pass

    semaphore = asyncio.Semaphore(min(_MAX_CONCURRENCY, len(missing_idxs)))

    async def _one(global_i: int) -> tuple[int, str]:
        async with semaphore:
            value = await _translate_one_text(client, texts[global_i], target_lang, glossary_terms, source_lang)
            return global_i, value

    filled = await asyncio.gather(*[_one(i) for i in missing_idxs])
    for global_i, value in filled:
        results[global_i] = value
    return [r or "" for r in results]


ProgressCallback = Callable[[int, int], Awaitable[None] | None]


async def translate_all(
    segments: list[dict],
    target_lang: str,
    on_progress: ProgressCallback | None = None,
    glossary_terms: list[tuple[str, str]] | None = None,
    source_lang: str | None = None,
) -> list[dict]:
    """Translate all segments via licensed APIs when configured, else batched Google Translate."""
    if not segments:
        return []

    async with httpx.AsyncClient() as client:
        output: list[dict | None] = [None] * len(segments)
        total = len(segments)
        done = 0

        for start in range(0, total, _BATCH_SIZE):
            batch = segments[start : start + _BATCH_SIZE]
            texts = [(seg.get("text") or "").strip() for seg in batch]
            nonempty_map = [(i, t) for i, t in enumerate(texts) if t]
            translated_by_local: dict[int, str] = {i: "" for i, t in enumerate(texts) if not t}
            if nonempty_map:
                values = await _translate_batch(
                    client, [t for _, t in nonempty_map], target_lang, glossary_terms, source_lang
                )
                for (local_i, _), value in zip(nonempty_map, values):
                    translated_by_local[local_i] = value

            for local_i, seg in enumerate(batch):
                output[start + local_i] = {**seg, "translated": translated_by_local.get(local_i, "")}
                done += 1

            if on_progress is not None:
                maybe = on_progress(done, total)
                if asyncio.iscoroutine(maybe):
                    await maybe

        return [item if item is not None else {**segments[i], "translated": ""} for i, item in enumerate(output)]
