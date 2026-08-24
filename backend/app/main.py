from pathlib import Path

from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from sqlalchemy import text

from app.config import get_settings
from app.database import SessionLocal
from app.middleware.rate_limit import RateLimitMiddleware
from app.pipeline.realtime.translator import warmup_ollama
from app.routers.call import router as call_router
from app.routers.auth import router as auth_router
from app.routers.glossary import router as glossary_router
from app.routers.jobs import router as jobs_router
from app.routers.public import router as public_router
from app.routers.upload import router as upload_router
from app.routers.webhooks import router as webhooks_router
from app.routers.ws import router as ws_router
from app.services.demo_seed import ensure_demo_user

settings = get_settings()
app = FastAPI(title=settings.app_name)
app.add_middleware(RateLimitMiddleware)

_cors_origins = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "http://localhost:5174",
    "http://127.0.0.1:5174",
    *settings.extra_cors_origins(),
]
app.add_middleware(
    CORSMiddleware,
    allow_origins=_cors_origins,
    allow_origin_regex=r"https://.*\.(trycloudflare\.com|up\.railway\.app|((inc1|eus|wus2|uks)\.)?devtunnels\.ms)",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["ETag"],
)


@app.exception_handler(HTTPException)
async def http_exception_handler(_: Request, exc: HTTPException) -> JSONResponse:
    if isinstance(exc.detail, dict) and {"error", "detail", "code"} <= set(exc.detail.keys()):
        payload = exc.detail
    else:
        payload = {"error": "Request Failed", "detail": str(exc.detail), "code": "HTTP_ERROR"}
    return JSONResponse(status_code=exc.status_code, content=payload)


@app.exception_handler(Exception)
async def generic_exception_handler(_: Request, exc: Exception) -> JSONResponse:
    detail = str(exc) if not settings.is_production else "An unexpected error occurred."
    return JSONResponse(
        status_code=500,
        content={"error": "Internal Server Error", "detail": detail, "code": "INTERNAL_ERROR"},
    )


@app.get("/health")
@app.get(f"{settings.api_prefix}/health")
async def health() -> dict:
    return {"status": "ok"}


@app.get("/ready")
@app.get(f"{settings.api_prefix}/ready")
async def ready() -> dict:
    checks: dict[str, str] = {"api": "ok"}
    try:
        async with SessionLocal() as session:
            await session.execute(text("SELECT 1"))
        checks["database"] = "ok"
    except Exception:
        checks["database"] = "error"
    try:
        import redis

        redis.Redis.from_url(settings.redis_url).ping()
        checks["redis"] = "ok"
    except Exception:
        checks["redis"] = "error"
    ok = all(value == "ok" for value in checks.values())
    return JSONResponse(status_code=200 if ok else 503, content={"status": "ok" if ok else "degraded", "checks": checks})


@app.on_event("startup")
async def startup_event() -> None:
    try:
        async with SessionLocal() as session:
            await ensure_demo_user(session)
    except Exception:
        pass

    try:
        await warmup_ollama()
    except Exception:
        pass


app.include_router(public_router, prefix=settings.api_prefix)
app.include_router(auth_router, prefix=settings.api_prefix)
app.include_router(upload_router, prefix=settings.api_prefix)
app.include_router(jobs_router, prefix=settings.api_prefix)
app.include_router(ws_router, prefix=settings.api_prefix)
app.include_router(call_router, prefix=settings.api_prefix)
app.include_router(glossary_router, prefix=settings.api_prefix)
app.include_router(webhooks_router, prefix=settings.api_prefix)

_WEB_DIST = Path("/app/web_dist")
if not _WEB_DIST.exists():
    _WEB_DIST = Path(__file__).resolve().parents[2] / "apps" / "web" / "dist"

if _WEB_DIST.exists():
    assets = _WEB_DIST / "assets"
    if assets.exists():
        app.mount("/assets", StaticFiles(directory=assets), name="web-assets")

    @app.get("/{full_path:path}")
    async def spa_fallback(full_path: str):
        if full_path.startswith("api/") or full_path == "api":
            raise HTTPException(status_code=404, detail="Not Found")
        candidate = _WEB_DIST / full_path
        if candidate.is_file():
            return FileResponse(candidate)
        return FileResponse(_WEB_DIST / "index.html")
