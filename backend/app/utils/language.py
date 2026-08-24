from __future__ import annotations

import re

# Display name / alias → BCP-47-ish code used internally.
LANGUAGE_MAP: dict[str, str] = {
    "english": "en",
    "tamil": "ta",
    "hindi": "hi",
    "bengali": "bn",
    "telugu": "te",
    "malayalam": "ml",
    "kannada": "kn",
    "marathi": "mr",
    "gujarati": "gu",
    "urdu": "ur",
    "french": "fr",
    "spanish": "es",
    "spanish (mexico)": "es-MX",
    "spanish (spain)": "es-ES",
    "german": "de",
    "italian": "it",
    "portuguese": "pt",
    "portuguese (brazil)": "pt-BR",
    "portuguese (portugal)": "pt-PT",
    "dutch": "nl",
    "polish": "pl",
    "turkish": "tr",
    "russian": "ru",
    "ukrainian": "uk",
    "swedish": "sv",
    "norwegian": "no",
    "finnish": "fi",
    "japanese": "ja",
    "korean": "ko",
    "chinese": "zh",
    "chinese (simplified)": "zh-Hans",
    "chinese (traditional)": "zh-Hant",
    "arabic": "ar",
    "thai": "th",
    "vietnamese": "vi",
    "indonesian": "id",
    "es-mx": "es-MX",
    "es-es": "es-ES",
    "pt-br": "pt-BR",
    "pt-pt": "pt-PT",
    "zh-hans": "zh-Hans",
    "zh-hant": "zh-Hant",
    "zh-cn": "zh-Hans",
    "zh-tw": "zh-Hant",
}

_BCP47_RE = re.compile(r"^[a-z]{2,3}(?:[-_][a-z0-9]{2,8})?$", re.IGNORECASE)


def normalize_lang_code(target_language: str) -> str:
    raw = (target_language or "").strip()
    if not raw:
        return "en"
    normalized = raw.lower().replace("_", "-")
    if normalized in LANGUAGE_MAP:
        return LANGUAGE_MAP[normalized]
    collapsed = normalized.replace("-", " ")
    if collapsed in LANGUAGE_MAP:
        return LANGUAGE_MAP[collapsed]
    if _BCP47_RE.match(normalized):
        base, _, region = normalized.partition("-")
        if not region:
            return base
        if region.lower() in {"hans", "hant"}:
            return f"{base}-{region.title()}"
        return f"{base}-{region.upper()}"
    return normalized[:2]


def base_lang(code: str) -> str:
    return normalize_lang_code(code).split("-", 1)[0]


def to_google_translate_code(target_language: str) -> str:
    code = normalize_lang_code(target_language)
    mapping = {
        "zh-Hans": "zh-CN",
        "zh-Hant": "zh-TW",
        "zh": "zh-CN",
        "pt-BR": "pt",
        "pt-PT": "pt",
        "es-MX": "es",
        "es-ES": "es",
    }
    return mapping.get(code, base_lang(code))


def to_deepl_code(target_language: str) -> str:
    code = normalize_lang_code(target_language)
    mapping = {
        "en": "EN",
        "es": "ES",
        "es-MX": "ES",
        "es-ES": "ES",
        "fr": "FR",
        "de": "DE",
        "it": "IT",
        "pt": "PT-BR",
        "pt-BR": "PT-BR",
        "pt-PT": "PT-PT",
        "nl": "NL",
        "pl": "PL",
        "ja": "JA",
        "ko": "KO",
        "zh": "ZH-HANS",
        "zh-Hans": "ZH-HANS",
        "zh-Hant": "ZH-HANT",
        "ru": "RU",
        "tr": "TR",
        "sv": "SV",
        "uk": "UK",
        "id": "ID",
        "ar": "AR",
    }
    return mapping.get(code, base_lang(code).upper())
