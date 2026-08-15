from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.config import get_settings
from app.database import SessionLocal
from app.pipeline.realtime.translator import warmup_ollama
from app.routers.call import router as call_router
from app.routers.auth import router as auth_router
from app.routers.jobs import router as jobs_router
from app.routers.upload import router as upload_router
from app.routers.ws import router as ws_router
from app.services.demo_seed import ensure_demo_user

settings = get_settings()
app = FastAPI(title=settings.app_name)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:5174",
        "http://127.0.0.1:5174",
    ],
    allow_origin_regex=r"https://.*\.(trycloudflare\.com|((inc1|eus|wus2|uks)\.)?devtunnels\.ms)",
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
    return JSONResponse(
        status_code=500,
        content={"error": "Internal Server Error", "detail": str(exc), "code": "INTERNAL_ERROR"},
    )


@app.get("/health")
@app.get(f"{settings.api_prefix}/health")
async def health() -> dict:
    """Public health check — available at `/health` and under the API prefix (e.g. `/api/v1/health`)."""
    return {"status": "ok"}


@app.on_event("startup")
async def startup_event() -> None:
    # Permanent demo account for Auto-fill demo login.
    try:
        async with SessionLocal() as session:
            await ensure_demo_user(session)
    except Exception:
        pass

    # Best effort warmup for realtime translation.
    try:
        await warmup_ollama()
    except Exception:
        pass


app.include_router(auth_router, prefix=settings.api_prefix)
app.include_router(upload_router, prefix=settings.api_prefix)
app.include_router(jobs_router, prefix=settings.api_prefix)
app.include_router(ws_router, prefix=settings.api_prefix)
app.include_router(call_router, prefix=settings.api_prefix)
