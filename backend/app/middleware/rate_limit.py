from __future__ import annotations

import time

from starlette.middleware.base import BaseHTTPMiddleware
from starlette.requests import Request
from starlette.responses import JSONResponse

from app.config import get_settings

settings = get_settings()
_hits: dict[str, list[float]] = {}


class RateLimitMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request: Request, call_next):
        path = request.url.path
        if path.endswith("/health") or path.endswith("/ready") or path.endswith("/public/config"):
            return await call_next(request)
        limit = max(int(settings.rate_limit_per_minute), 10)
        key = request.client.host if request.client else "unknown"
        now = time.time()
        window = _hits.setdefault(key, [])
        cutoff = now - 60
        window[:] = [stamp for stamp in window if stamp > cutoff]
        if len(window) >= limit:
            return JSONResponse(
                status_code=429,
                content={"error": "Too Many Requests", "detail": "Slow down and try again shortly.", "code": "RATE_LIMITED"},
            )
        window.append(now)
        return await call_next(request)
