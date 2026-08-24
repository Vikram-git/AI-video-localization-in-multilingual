from fastapi import APIRouter

from app.config import get_settings
from app.pipeline.providers.translation import licensed_provider_name
from app.utils.plans import plans_public

router = APIRouter(tags=["public"])
settings = get_settings()


@router.get("/public/config")
async def public_config() -> dict:
    ice = [{"urls": settings.stun_server}]
    if settings.turn_server:
        ice.append(
            {
                "urls": settings.turn_server,
                "username": settings.turn_username,
                "credential": settings.turn_credential,
            }
        )
    return {
        "app": settings.app_name,
        "environment": settings.environment,
        "demo_mode": settings.demo_enabled,
        "sso": {"google": bool(settings.google_oauth_client_id), "apple": False},
        "translation_provider": licensed_provider_name() or ("unlicensed_google" if settings.unlicensed_translate_allowed else None),
        "ice_servers": ice,
        "plans": plans_public(),
        "retention_days": settings.retention_days,
        "ui_locales": ["en", "es", "pt", "fr", "ja", "zh", "hi", "ar"],
    }
