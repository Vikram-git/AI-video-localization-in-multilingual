"""Offline neural machine translation via Helsinki-NLP OPUS-MT (MarianMT)."""

from __future__ import annotations

import threading
from functools import lru_cache

from app.config import get_settings
from app.utils.language import base_lang, normalize_lang_code

settings = get_settings()

# 48 language pairs aligned with the IEEE paper (12 source languages → 48 directed pairs).
OPUS_MT_MODELS: dict[tuple[str, str], str] = {
    ("en", "de"): "Helsinki-NLP/opus-mt-en-de",
    ("en", "fr"): "Helsinki-NLP/opus-mt-en-fr",
    ("en", "es"): "Helsinki-NLP/opus-mt-en-es",
    ("en", "it"): "Helsinki-NLP/opus-mt-en-it",
    ("en", "pt"): "Helsinki-NLP/opus-mt-en-pt",
    ("en", "ru"): "Helsinki-NLP/opus-mt-en-ru",
    ("en", "zh"): "Helsinki-NLP/opus-mt-en-zh",
    ("en", "ja"): "Helsinki-NLP/opus-mt-en-jap",
    ("en", "hi"): "Helsinki-NLP/opus-mt-en-hi",
    ("en", "ar"): "Helsinki-NLP/opus-mt-en-ar",
    ("en", "nl"): "Helsinki-NLP/opus-mt-en-nl",
    ("en", "ta"): "Helsinki-NLP/opus-mt-en-tam",
    ("en", "tr"): "Helsinki-NLP/opus-mt-en-tr",
    ("en", "pl"): "Helsinki-NLP/opus-mt-en-pl",
    ("en", "sv"): "Helsinki-NLP/opus-mt-en-sv",
    ("en", "fi"): "Helsinki-NLP/opus-mt-en-fi",
    ("en", "cs"): "Helsinki-NLP/opus-mt-en-cs",
    ("en", "el"): "Helsinki-NLP/opus-mt-en-el",
    ("en", "uk"): "Helsinki-NLP/opus-mt-en-uk",
    ("en", "ro"): "Helsinki-NLP/opus-mt-en-ro",
    ("en", "hu"): "Helsinki-NLP/opus-mt-en-hu",
    ("en", "vi"): "Helsinki-NLP/opus-mt-en-vi",
    ("en", "th"): "Helsinki-NLP/opus-mt-en-th",
    ("en", "ko"): "Helsinki-NLP/opus-mt-en-ko",
    ("en", "bn"): "Helsinki-NLP/opus-mt-en-bn",
    ("en", "ms"): "Helsinki-NLP/opus-mt-en-ms",
    ("en", "id"): "Helsinki-NLP/opus-mt-en-id",
    ("en", "he"): "Helsinki-NLP/opus-mt-en-he",
    ("en", "fa"): "Helsinki-NLP/opus-mt-en-fa",
    ("fr", "en"): "Helsinki-NLP/opus-mt-fr-en",
    ("de", "en"): "Helsinki-NLP/opus-mt-de-en",
    ("es", "en"): "Helsinki-NLP/opus-mt-es-en",
    ("it", "en"): "Helsinki-NLP/opus-mt-it-en",
    ("pt", "en"): "Helsinki-NLP/opus-mt-pt-en",
    ("ru", "en"): "Helsinki-NLP/opus-mt-ru-en",
    ("zh", "en"): "Helsinki-NLP/opus-mt-zh-en",
    ("ja", "en"): "Helsinki-NLP/opus-mt-jap-en",
    ("hi", "en"): "Helsinki-NLP/opus-mt-hi-en",
    ("ar", "en"): "Helsinki-NLP/opus-mt-ar-en",
    ("nl", "en"): "Helsinki-NLP/opus-mt-nl-en",
    ("tr", "en"): "Helsinki-NLP/opus-mt-tr-en",
    ("pl", "en"): "Helsinki-NLP/opus-mt-pl-en",
    ("sv", "en"): "Helsinki-NLP/opus-mt-sv-en",
    ("fi", "en"): "Helsinki-NLP/opus-mt-fi-en",
    ("cs", "en"): "Helsinki-NLP/opus-mt-cs-en",
    ("el", "en"): "Helsinki-NLP/opus-mt-el-en",
    ("uk", "en"): "Helsinki-NLP/opus-mt-uk-en",
    ("ro", "en"): "Helsinki-NLP/opus-mt-ro-en",
}

_model_cache: dict[str, tuple[object, object]] = {}
_model_lock = threading.Lock()


def supported_opus_pairs() -> list[tuple[str, str]]:
    return sorted(OPUS_MT_MODELS.keys())


def opus_mt_available(source_lang: str, target_lang: str) -> bool:
    src = base_lang(source_lang)
    tgt = base_lang(normalize_lang_code(target_lang))
    return (src, tgt) in OPUS_MT_MODELS


def _resolve_model_id(source_lang: str, target_lang: str) -> str | None:
    src = base_lang(source_lang)
    tgt = base_lang(normalize_lang_code(target_lang))
    return OPUS_MT_MODELS.get((src, tgt))


@lru_cache(maxsize=1)
def _transformers_available() -> bool:
    try:
        import transformers  # noqa: F401

        return True
    except ImportError:
        return False


def _load_model(model_id: str) -> tuple[object, object]:
    with _model_lock:
        cached = _model_cache.get(model_id)
        if cached is not None:
            return cached
        from transformers import MarianMTModel, MarianTokenizer

        tokenizer = MarianTokenizer.from_pretrained(model_id)
        model = MarianMTModel.from_pretrained(model_id)
        model.eval()
        bundle = (tokenizer, model)
        _model_cache[model_id] = bundle
        return bundle


def translate_opus_mt(text: str, source_lang: str, target_lang: str) -> str | None:
    """Translate text with OPUS-MT. Returns None when the pair is unsupported or libraries are missing."""
    cleaned = (text or "").strip()
    if not cleaned:
        return ""
    if not _transformers_available():
        return None

    model_id = _resolve_model_id(source_lang, target_lang)
    if not model_id:
        return None

    try:
        import torch

        tokenizer, model = _load_model(model_id)
        inputs = tokenizer(cleaned, return_tensors="pt", truncation=True, max_length=512)
        with torch.no_grad():
            outputs = model.generate(**inputs, max_length=512, num_beams=4)
        return tokenizer.decode(outputs[0], skip_special_tokens=True).strip()
    except Exception:
        return None


def translate_opus_mt_batch(texts: list[str], source_lang: str, target_lang: str) -> list[str | None]:
    return [translate_opus_mt(text, source_lang, target_lang) for text in texts]
