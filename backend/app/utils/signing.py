from __future__ import annotations

import hashlib
import hmac
import time
from urllib.parse import parse_qs, urlencode, urlparse, urlunparse

from app.config import get_settings

settings = get_settings()


def sign_media(key: str, expires_at: int | None = None) -> tuple[int, str]:
    exp = expires_at or int(time.time()) + int(settings.signed_url_ttl_seconds)
    digest = hmac.new(settings.jwt_secret.encode("utf-8"), f"{key}:{exp}".encode("utf-8"), hashlib.sha256).hexdigest()
    return exp, digest


def verify_media_signature(key: str, exp: str | None, sig: str | None) -> bool:
    if not settings.is_production:
        return True
    if not exp or not sig:
        return False
    try:
        expires = int(exp)
    except ValueError:
        return False
    if expires < int(time.time()):
        return False
    _, expected = sign_media(key, expires)
    return hmac.compare_digest(expected, sig)


def with_media_signature(url: str, key: str) -> str:
    if not settings.is_production:
        return url
    exp, sig = sign_media(key)
    parsed = urlparse(url)
    query = dict(parse_qs(parsed.query, keep_blank_values=True))
    flat = {k: v[-1] if isinstance(v, list) else v for k, v in query.items()}
    flat["exp"] = str(exp)
    flat["sig"] = sig
    return urlunparse(parsed._replace(query=urlencode(flat)))
