from __future__ import annotations

from dataclasses import dataclass

PLAN_FREE = "free"
PLAN_CREATOR = "creator"
PLAN_TEAM = "team"


@dataclass(frozen=True)
class PlanLimits:
    id: str
    label: str
    monthly_minutes: int
    max_concurrent_jobs: int
    watermark: bool
    voice_clone: bool
    lip_sync: bool
    glossary: bool
    webhooks: bool
    max_targets_per_upload: int
    max_webhooks: int


PLANS: dict[str, PlanLimits] = {
    PLAN_FREE: PlanLimits(
        id=PLAN_FREE,
        label="Free",
        monthly_minutes=3,
        max_concurrent_jobs=1,
        watermark=True,
        voice_clone=False,
        lip_sync=False,
        glossary=False,
        webhooks=False,
        max_targets_per_upload=1,
        max_webhooks=0,
    ),
    PLAN_CREATOR: PlanLimits(
        id=PLAN_CREATOR,
        label="Creator",
        monthly_minutes=120,
        max_concurrent_jobs=3,
        watermark=False,
        voice_clone=True,
        lip_sync=True,
        glossary=True,
        webhooks=True,
        max_targets_per_upload=4,
        max_webhooks=5,
    ),
    PLAN_TEAM: PlanLimits(
        id=PLAN_TEAM,
        label="Team",
        monthly_minutes=600,
        max_concurrent_jobs=8,
        watermark=False,
        voice_clone=True,
        lip_sync=True,
        glossary=True,
        webhooks=True,
        max_targets_per_upload=8,
        max_webhooks=20,
    ),
}


def get_plan(plan_id: str | None) -> PlanLimits:
    key = (plan_id or PLAN_FREE).strip().lower()
    return PLANS.get(key, PLANS[PLAN_FREE])


def plans_public() -> list[dict[str, object]]:
    return [
        {
            "id": plan.id,
            "label": plan.label,
            "monthly_minutes": plan.monthly_minutes,
            "max_concurrent_jobs": plan.max_concurrent_jobs,
            "watermark": plan.watermark,
            "voice_clone": plan.voice_clone,
            "lip_sync": plan.lip_sync,
            "glossary": plan.glossary,
            "webhooks": plan.webhooks,
            "max_targets_per_upload": plan.max_targets_per_upload,
        }
        for plan in PLANS.values()
    ]
