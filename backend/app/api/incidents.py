"""Incident reporting and public tracking API endpoints (Module 1 — Phase 2)."""

from typing import Annotated

from fastapi import APIRouter, Depends, File, Form, UploadFile, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.auth import get_current_user, get_current_user_optional
from app.core.database import get_db_session
from app.models.enums import IncidentType, LocationSource
from app.models.user import User
from app.services.incidents import (
    IncidentPublicResponse,
    PublicFeedIncident,
    VoteRequest,
    VoteResponse,
    cast_incident_vote,
    create_incident,
    get_incident_by_reference,
    list_incidents_for_reporter,
    list_public_incident_feed,
    to_public_projection,
)

router = APIRouter(prefix="/api/v1", tags=["incidents"])


@router.post(
    "/incidents",
    response_model=IncidentPublicResponse,
    status_code=status.HTTP_201_CREATED,
)
async def submit_incident(
    incident_type: Annotated[IncidentType, Form(...)],
    description: Annotated[str, Form(...)],
    location_text: Annotated[str, Form(...)],
    db: Annotated[AsyncSession, Depends(get_db_session)],
    current_user: Annotated[User | None, Depends(get_current_user_optional)],
    latitude: Annotated[float | None, Form()] = None,
    longitude: Annotated[float | None, Form()] = None,
    location_accuracy_m: Annotated[float | None, Form()] = None,
    location_source: Annotated[LocationSource, Form()] = LocationSource.TEXT,
    idempotency_key: Annotated[str | None, Form()] = None,
    image: Annotated[UploadFile | None, File()] = None,
) -> IncidentPublicResponse:
    """Submit a new emergency incident (supports both anonymous and Clerk-authenticated users)."""
    incident = await create_incident(
        db,
        incident_type=incident_type,
        description=description,
        location_text=location_text,
        latitude=latitude,
        longitude=longitude,
        location_accuracy_m=location_accuracy_m,
        location_source=location_source,
        idempotency_key=idempotency_key,
        reporter=current_user,
        image=image,
    )
    return to_public_projection(incident)


@router.get("/incidents/public-feed", response_model=list[PublicFeedIncident])
async def public_incident_feed(
    db: Annotated[AsyncSession, Depends(get_db_session)],
) -> list[PublicFeedIncident]:
    """Return recent privacy-safe incidents with community real/fake vote counts."""
    return await list_public_incident_feed(db)


@router.post("/incidents/{reference}/vote", response_model=VoteResponse)
async def vote_on_incident(
    reference: str,
    payload: VoteRequest,
    db: Annotated[AsyncSession, Depends(get_db_session)],
    current_user: Annotated[User | None, Depends(get_current_user_optional)],
) -> VoteResponse:
    """Cast or update a REAL/FAKE community verification vote for an incident."""
    voter_key = current_user.id if current_user else (payload.voter_key or "anon")
    return await cast_incident_vote(
        db,
        reference=reference,
        vote=payload.vote,
        voter_key=voter_key,
    )


@router.get("/incidents/{reference}", response_model=IncidentPublicResponse)
async def track_incident(
    reference: str,
    db: Annotated[AsyncSession, Depends(get_db_session)],
) -> IncidentPublicResponse:
    """Return privacy-safe tracking information for an incident reference."""
    incident = await get_incident_by_reference(db, reference)
    return to_public_projection(incident)


@router.get("/me/incidents", response_model=list[IncidentPublicResponse])
async def my_incidents(
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db_session)],
) -> list[IncidentPublicResponse]:
    """List incidents submitted by the currently authenticated citizen."""
    incidents = await list_incidents_for_reporter(db, current_user.id)
    return [to_public_projection(item) for item in incidents]
