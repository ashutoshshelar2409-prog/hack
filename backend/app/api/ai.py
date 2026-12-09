"""AI/ML Star Feature advisory API routes (Phase 7)."""

from typing import Annotated

from fastapi import APIRouter, Depends, Query
from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.auth import require_roles
from app.core.database import get_db_session
from app.models.enums import UserRole
from app.models.user import User
from app.services.ai_advisory import (
    AiDecisionRequest,
    AiFlagUpdateRequest,
    AiSuggestionResponse,
    HotspotsResponse,
    ResourceRecommendationsResponse,
    ShelterRecommendationsResponse,
    compute_hotspots,
    get_ai_flags,
    link_duplicate_incident,
    list_incident_suggestions,
    recommend_resources_for_incident,
    recommend_shelters,
    record_suggestion_decision,
    set_ai_flag,
    unlink_duplicate_incident,
)

router = APIRouter(prefix="/api/v1", tags=["ai-advisory"])


class LinkDuplicateRequest(BaseModel):
    primary_id: str


@router.get("/admin/ai/config", response_model=dict[str, bool])
async def admin_get_ai_config(
    _admin: Annotated[User, Depends(require_roles(UserRole.ADMIN))],
    db: Annotated[AsyncSession, Depends(get_db_session)],
) -> dict[str, bool]:
    """Read current AI feature flags (Admin-only)."""
    return await get_ai_flags(db)


@router.patch("/admin/ai/config", response_model=dict[str, bool])
async def admin_update_ai_config(
    payload: AiFlagUpdateRequest,
    admin_user: Annotated[User, Depends(require_roles(UserRole.ADMIN))],
    db: Annotated[AsyncSession, Depends(get_db_session)],
) -> dict[str, bool]:
    """Toggle an AI feature flag (Admin-only, audited)."""
    return await set_ai_flag(db, admin=admin_user, key=payload.key, enabled=payload.enabled)


@router.get(
    "/responder/incidents/{incident_id}/ai-suggestions",
    response_model=list[AiSuggestionResponse],
)
async def responder_get_ai_suggestions(
    incident_id: str,
    _responder: Annotated[User, Depends(require_roles(UserRole.RESPONDER, UserRole.ADMIN))],
    db: Annotated[AsyncSession, Depends(get_db_session)],
) -> list[AiSuggestionResponse]:
    """List advisory AI suggestions for an incident."""
    return await list_incident_suggestions(db, incident_id)


@router.post(
    "/responder/ai-suggestions/{suggestion_id}/decision",
    response_model=AiSuggestionResponse,
)
async def responder_decide_ai_suggestion(
    suggestion_id: str,
    payload: AiDecisionRequest,
    responder: Annotated[User, Depends(require_roles(UserRole.RESPONDER, UserRole.ADMIN))],
    db: Annotated[AsyncSession, Depends(get_db_session)],
) -> AiSuggestionResponse:
    """Record responder acceptance, override, or dismissal of an AI suggestion."""
    return await record_suggestion_decision(
        db, responder=responder, suggestion_id=suggestion_id, payload=payload
    )


@router.post("/responder/incidents/{incident_id}/link")
async def responder_link_duplicate(
    incident_id: str,
    payload: LinkDuplicateRequest,
    responder: Annotated[User, Depends(require_roles(UserRole.RESPONDER, UserRole.ADMIN))],
    db: Annotated[AsyncSession, Depends(get_db_session)],
) -> dict[str, str]:
    """Human-confirmed duplicate linking."""
    await link_duplicate_incident(
        db, responder=responder, incident_id=incident_id, primary_id=payload.primary_id
    )
    return {"status": "linked"}


@router.delete("/responder/incidents/{incident_id}/link")
async def responder_unlink_duplicate(
    incident_id: str,
    responder: Annotated[User, Depends(require_roles(UserRole.RESPONDER, UserRole.ADMIN))],
    db: Annotated[AsyncSession, Depends(get_db_session)],
) -> dict[str, str]:
    """Unlink a duplicate incident."""
    await unlink_duplicate_incident(db, responder=responder, incident_id=incident_id)
    return {"status": "unlinked"}


@router.get(
    "/responder/incidents/{incident_id}/resource-recommendations",
    response_model=ResourceRecommendationsResponse,
)
async def responder_resource_recommendations(
    incident_id: str,
    _responder: Annotated[User, Depends(require_roles(UserRole.RESPONDER, UserRole.ADMIN))],
    db: Annotated[AsyncSession, Depends(get_db_session)],
) -> ResourceRecommendationsResponse:
    """Return advisory ranked AVAILABLE resources for an incident."""
    return await recommend_resources_for_incident(db, incident_id)


@router.get("/responder/analytics/hotspots", response_model=HotspotsResponse)
async def responder_hotspots(
    _responder: Annotated[User, Depends(require_roles(UserRole.RESPONDER, UserRole.ADMIN))],
    db: Annotated[AsyncSession, Depends(get_db_session)],
    k_threshold: int = Query(default=2, ge=1, le=50),
    include_demo: bool = False,
) -> HotspotsResponse:
    """Compute privacy-safe hotspot clusters and Leaflet.heat points."""
    return await compute_hotspots(db, k_threshold=k_threshold, include_demo=include_demo)


@router.get("/shelters/recommend", response_model=ShelterRecommendationsResponse)
async def public_recommend_shelters(
    db: Annotated[AsyncSession, Depends(get_db_session)],
    lat: float = Query(..., ge=-90, le=90),
    lng: float = Query(..., ge=-180, le=180),
    needs: str | None = None,
) -> ShelterRecommendationsResponse:
    """Public smart shelter recommendation with distance, reasons, and hazard warnings."""
    return await recommend_shelters(db, lat=lat, lng=lng, needs=needs)
