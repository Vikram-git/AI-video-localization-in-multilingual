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
    "german": "de",
    "italian": "it",
    "portuguese": "pt",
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
    "arabic": "ar",
    "thai": "th",
    "vietnamese": "vi",
    "indonesian": "id",
}


def normalize_lang_code(target_language: str) -> str:
    normalized = target_language.strip().lower()
    return LANGUAGE_MAP.get(normalized, normalized[:2])
