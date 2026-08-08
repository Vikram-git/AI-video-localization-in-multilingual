import re
import socket
import ssl
import subprocess
import threading
import tempfile
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

import httpx
import numpy as np
import torch
from pydub import AudioSegment
from TTS.api import TTS

from app.config import get_settings
from app.utils.language import normalize_lang_code

settings = get_settings()
tts_model = TTS(settings.tts_model)

_BROWSER_USER_AGENT = (
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) "
    "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36"
)
_GOOGLE_TRANSLATE_HOSTS = ("translate.google.com", "translate.google.co.in")

# XTTS-v2 multilingual set (fallback when introspection returns empty — never assume unsupported langs work).
_XTTS_KNOWN_MULTILING_LANGS: frozenset[str] = frozenset(
    {"en", "es", "fr", "de", "it", "pt", "pl", "tr", "ru", "nl", "cs", "ar", "zh-cn", "hu", "ko", "ja", "hi"}
)

_tamil_mms_lock = threading.Lock()
_tamil_mms_bundle: tuple[object, object] | None = None
_MAX_SPEEDUP = 1.6
_MIN_CLIP_MS = 250


def _default_speaker() -> str | None:
    speakers = getattr(tts_model, "speakers", None)
    if isinstance(speakers, dict) and speakers:
        return str(next(iter(speakers.keys())))
    if isinstance(speakers, (list, tuple, set)) and speakers:
        return str(next(iter(speakers)))

    try:
        speaker_manager = tts_model.synthesizer.tts_model.speaker_manager
    except Exception:
        speaker_manager = None

    if speaker_manager is not None:
        name_to_id = getattr(speaker_manager, "name_to_id", None)
        if name_to_id is not None:
            try:
                return str(next(iter(name_to_id)))
            except StopIteration:
                pass
        sm_speakers = getattr(speaker_manager, "speakers", None)
        if isinstance(sm_speakers, dict) and sm_speakers:
            return str(next(iter(sm_speakers.keys())))

    return None


def _supported_languages() -> set[str]:
    try:
        langs = getattr(tts_model.synthesizer.tts_model.config, "languages", None)
    except Exception:
        langs = None
    if isinstance(langs, (list, tuple, set)):
        inferred = {str(lang).lower() for lang in langs}
        if inferred:
            return inferred
    # Avoid empty set: that used to make _xtts_lang_for() return any lang_code and break Tamil.
    return set(_XTTS_KNOWN_MULTILING_LANGS)


def _chunk_text(text: str, max_len: int = 180) -> list[str]:
    normalized = re.sub(r"\s+", " ", text).strip()
    if not normalized:
        return []
    pieces = re.split(r"(?<=[.!?।])\s+", normalized)
    chunks: list[str] = []
    current = ""
    for piece in pieces:
        piece = piece.strip()
        if not piece:
            continue
        if len(piece) > max_len:
            words = piece.split()
            for word in words:
                candidate = f"{current} {word}".strip() if current else word
                if len(candidate) <= max_len:
                    current = candidate
                else:
                    if current:
                        chunks.append(current)
                    current = word
            continue
        candidate = f"{current} {piece}".strip() if current else piece
        if len(candidate) <= max_len:
            current = candidate
        else:
            if current:
                chunks.append(current)
            current = piece
    if current:
        chunks.append(current)
    return chunks


def _build_google_tts_url(host: str, lang_code: str, chunk: str, client_marker: str) -> str:
    query = urllib.parse.urlencode(
        {"ie": "UTF-8", "client": client_marker, "tl": lang_code, "q": chunk},
        encoding="utf-8",
    )
    return f"https://{host}/translate_tts?{query}"


def _fetch_google_chunk_mp3_bytes(lang_code: str, chunk: str) -> bytes:
    """Translate TTS occasionally drops TLS connections; retries + urllib path improve reliability."""
    clients = ("gtx", "tw-ob")
    timeout_s = 45.0
    last_err: Exception | None = None
    attempts = len(_GOOGLE_TRANSLATE_HOSTS) * len(clients) * 2
    for attempt in range(attempts):
        host = _GOOGLE_TRANSLATE_HOSTS[attempt % len(_GOOGLE_TRANSLATE_HOSTS)]
        client_marker = clients[(attempt // len(_GOOGLE_TRANSLATE_HOSTS)) % len(clients)]
        url = _build_google_tts_url(host, lang_code, chunk, client_marker)
        try:
            if attempt % 2 == 0:
                req = urllib.request.Request(url, headers={"User-Agent": _BROWSER_USER_AGENT})
                with urllib.request.urlopen(req, timeout=timeout_s) as resp:
                    data = resp.read()
                if len(data) < 32:
                    raise ValueError(f"unexpectedly small TTS response ({len(data)} bytes)")
                return data
            with httpx.Client(timeout=timeout_s, http2=False, follow_redirects=True, verify=True) as hclient:
                response = hclient.get(url, headers={"User-Agent": _BROWSER_USER_AGENT})
                response.raise_for_status()
                body = response.content
                if len(body) < 32:
                    raise ValueError(f"unexpectedly small TTS response ({len(body)} bytes)")
                return body
        except Exception as exc:  # pragma: no cover — network-heavy
            last_err = exc
            time.sleep(0.28 * (1 + (attempt % 4)))
            continue
    assert last_err is not None
    raise last_err


def _get_tamil_mms_bundle() -> tuple:
    """Lazy-load Facebook MMS Tamil VITS once per worker."""
    global _tamil_mms_bundle
    with _tamil_mms_lock:
        if _tamil_mms_bundle is not None:
            return _tamil_mms_bundle
        from transformers import AutoTokenizer, VitsModel

        model_id = settings.tamil_tts_model
        tokenizer = AutoTokenizer.from_pretrained(model_id)
        model = VitsModel.from_pretrained(model_id).eval()
        _tamil_mms_bundle = (tokenizer, model)
        return _tamil_mms_bundle


def _synthesize_mms_tamil_segment_audio(text: str) -> AudioSegment:
    """Local neural TTS for Tamil when Google Translate TTS fails (offline / TLS issues)."""
    tokenizer, model = _get_tamil_mms_bundle()
    chunks = _chunk_text(text, max_len=400)
    if not chunks:
        raise ValueError("No text available for Tamil MMS TTS")
    sr = int(getattr(model.config, "sampling_rate", None) or 16000)

    combined = AudioSegment.silent(duration=0)
    for chunk in chunks:
        inputs = tokenizer(chunk, return_tensors="pt")
        with torch.no_grad():
            waveform = model(**inputs).waveform
        samples = waveform.squeeze().float().cpu().numpy()
        pcm_i16 = np.clip(samples * 32767.0, -32768, 32767).astype(np.int16)
        seg = AudioSegment(pcm_i16.tobytes(), sample_width=2, frame_rate=sr, channels=1)
        combined += seg + AudioSegment.silent(duration=80)
    return combined


def _synthesize_google_tts_segment_audio(text: str, lang_code: str) -> AudioSegment:
    chunks = _chunk_text(text)
    if not chunks:
        raise ValueError(f"No text available for Google TTS synthesis (lang={lang_code})")

    combined = AudioSegment.silent(duration=0)
    with tempfile.TemporaryDirectory(prefix=f"linguavid-{lang_code}-google-tts-") as tmpdir:
        for index, chunk in enumerate(chunks):
            mp3_path = Path(tmpdir) / f"chunk-{index}.mp3"
            mp3_path.write_bytes(_fetch_google_chunk_mp3_bytes(lang_code, chunk))
            combined += AudioSegment.from_file(str(mp3_path), format="mp3")
            combined += AudioSegment.silent(duration=80)
    return combined


def _synthesize_xtts_segment_audio(text: str, lang_code: str) -> AudioSegment:
    with tempfile.TemporaryDirectory(prefix="linguavid-xtts-seg-") as tmpdir:
        wav_path = str(Path(tmpdir) / "segment.wav")
        kwargs = {"text": text, "language": lang_code, "file_path": wav_path, "split_sentences": True}
        speaker = _default_speaker()
        if speaker:
            kwargs["speaker"] = speaker
        tts_model.tts_to_file(**kwargs)
        return AudioSegment.from_file(wav_path)


def _atempo_chain(speed: float) -> list[str]:
    # ffmpeg atempo filter only accepts 0.5..2.0; chain factors for higher speeds.
    speed = max(0.5, speed)
    factors: list[float] = []
    remaining = speed
    while remaining > 2.0:
        factors.append(2.0)
        remaining /= 2.0
    factors.append(remaining)
    return [f"atempo={factor:.4f}" for factor in factors]


def _time_stretch(audio: AudioSegment, speed: float) -> AudioSegment:
    if speed <= 1.0001:
        return audio
    with tempfile.TemporaryDirectory(prefix="linguavid-atempo-") as tmpdir:
        in_path = str(Path(tmpdir) / "in.wav")
        out_path = str(Path(tmpdir) / "out.wav")
        audio.export(in_path, format="wav")
        filter_chain = ",".join(_atempo_chain(speed))
        try:
            subprocess.run(
                ["ffmpeg", "-y", "-i", in_path, "-filter:a", filter_chain, out_path],
                check=True,
                stdout=subprocess.DEVNULL,
                stderr=subprocess.PIPE,
            )
            return AudioSegment.from_file(out_path)
        except subprocess.CalledProcessError:
            # As a last resort, hard-truncate to keep timing tight.
            return audio


def _fit_to_window(clip: AudioSegment, target_ms: int) -> AudioSegment:
    if target_ms <= 0:
        return AudioSegment.silent(duration=0)
    clip_ms = len(clip)
    if clip_ms <= target_ms:
        return clip + AudioSegment.silent(duration=target_ms - clip_ms)
    speed = clip_ms / max(target_ms, 1)
    speed = min(speed, _MAX_SPEEDUP)
    stretched = _time_stretch(clip, speed)
    if len(stretched) > target_ms:
        stretched = stretched[:target_ms]
    elif len(stretched) < target_ms:
        stretched = stretched + AudioSegment.silent(duration=target_ms - len(stretched))
    return stretched


def _xtts_lang_for(lang_code: str) -> str | None:
    """Return the XTTS language code to use, or None if XTTS cannot serve this language."""
    supported = _supported_languages()
    if not supported:
        # If we can't introspect the model, fall back to assuming the raw code works.
        return lang_code
    if lang_code in supported:
        return lang_code
    if lang_code == "zh" and "zh-cn" in supported:
        return "zh-cn"
    return None


def _should_use_google_tts(lang_code: str) -> bool:
    return _xtts_lang_for(lang_code) is None


def _chain_contains_type(exc: BaseException | None, *types: type) -> bool:
    seen_ids: set[int] = set()
    cur: BaseException | None = exc
    while cur is not None and id(cur) not in seen_ids:
        seen_ids.add(id(cur))
        if isinstance(cur, types):
            return True
        cur = cur.__cause__ or cur.__context__
    return False


def _is_network_error(exc: Exception) -> bool:
    if isinstance(exc, (httpx.HTTPError, socket.gaierror, TimeoutError, ConnectionError)):
        return True
    if isinstance(exc, (urllib.error.URLError, urllib.error.ContentTooShortError)):
        return True
    # SSL EOF/transient teardown often surfaces nested under httpx / urllib wrappers.
    if _chain_contains_type(exc, ssl.SSLError):
        return True
    return False


def resolve_tts_language(target_language: str) -> str:
    """Validate that we can produce TTS for this language. Returns the canonical code.

    Languages outside XTTS's supported set are routed to the Google TTS fallback,
    so this function no longer raises for them.
    """
    lang_code = normalize_lang_code(target_language).lower()
    if _should_use_google_tts(lang_code):
        return lang_code
    return _xtts_lang_for(lang_code) or lang_code


def _synthesize_segment(text: str, lang_code: str) -> AudioSegment:
    # Preferred route by language support detection.
    prefer_google = _should_use_google_tts(lang_code)
    errors: list[Exception] = []

    if prefer_google:
        try:
            return _synthesize_google_tts_segment_audio(text, lang_code)
        except Exception as exc:
            errors.append(exc)
        # Tamil is not in XTTS — use local MMS instead of a doomed XTTS attempt.
        if lang_code == "ta":
            try:
                return _synthesize_mms_tamil_segment_audio(text)
            except Exception as mms_exc:
                errors.append(mms_exc)
        # If Google failed for a network/TLS reason and XTTS actually supports this code, try XTTS.
        xtts_lang = _xtts_lang_for(lang_code)
        if xtts_lang is not None and errors and _is_network_error(errors[0]):
            try:
                return _synthesize_xtts_segment_audio(text, xtts_lang)
            except Exception as exc:
                errors.append(exc)
        raise RuntimeError(
            f"TTS failed for '{lang_code}' (Google + fallbacks): "
            f"{'; '.join(str(e) for e in errors)}"
        ) from errors[-1]

    # XTTS first for supported languages; fall back to Google only if XTTS fails.
    xtts_lang = _xtts_lang_for(lang_code) or lang_code
    try:
        return _synthesize_xtts_segment_audio(text, xtts_lang)
    except Exception as exc:
        errors.append(exc)
        try:
            return _synthesize_google_tts_segment_audio(text, lang_code)
        except Exception as google_exc:
            errors.append(google_exc)
            raise RuntimeError(
                f"Both XTTS and Google TTS failed for '{lang_code}': "
                f"{'; '.join(str(e) for e in errors)}"
            ) from google_exc


def synthesize_tts_aligned(
    segments: list[dict],
    target_language: str,
    output_path: str,
    total_duration_seconds: float,
) -> str:
    lang_code = resolve_tts_language(target_language)
    if not segments:
        raise ValueError("No segments provided for aligned TTS")

    total_ms = max(int(total_duration_seconds * 1000), int(max(seg.get("end", 0) for seg in segments) * 1000))
    master = AudioSegment.silent(duration=total_ms)

    for seg in segments:
        translated = (seg.get("translated") or "").strip()
        if not translated:
            continue
        start_ms = max(int(float(seg.get("start", 0)) * 1000), 0)
        end_ms = max(int(float(seg.get("end", start_ms / 1000)) * 1000), start_ms + _MIN_CLIP_MS)
        window_ms = max(end_ms - start_ms, _MIN_CLIP_MS)

        try:
            clip = _synthesize_segment(translated, lang_code)
        except Exception as exc:
            raise RuntimeError(
                f"TTS synthesis failed for segment starting at {start_ms / 1000:.2f}s in '{lang_code}': {exc}"
            ) from exc

        clip = clip.set_frame_rate(16000).set_channels(1)
        fitted = _fit_to_window(clip, window_ms)
        master = master.overlay(fitted, position=start_ms)

    master.export(output_path, format="wav")
    return output_path


def synthesize_tts(segments: list[dict], target_language: str, output_path: str) -> str:
    text = " ".join(segment["translated"] for segment in segments if segment.get("translated"))
    if not text.strip():
        raise ValueError("No translated text available for TTS")

    lang_code = resolve_tts_language(target_language)
    try:
        audio = _synthesize_segment(text, lang_code)
        audio.set_frame_rate(16000).set_channels(1).export(output_path, format="wav")
    except Exception as exc:
        raise RuntimeError(f"TTS synthesis failed for language '{lang_code}': {exc}") from exc
    return output_path
