"""Responder incident operations API routes (Phase 3)."""

from typing import Annotated

from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.auth import require_roles
from app.core.database import get_db_session
from app.models.enums import IncidentPriority, IncidentStatus, IncidentType, UserRole
from app.models.user import User
from app.services.responder_incidents import (
    IncidentResponderResponse,
    ResponderIncidentUpdateRequest,
    ResponderQueueResponse,
    get_responder_incident,
    list_responder_incidents,
    to_responder_projection,
    update_responder_incident,
)

router = APIRouter(prefix="/api/v1/responder", tags=["responder"])


@router.get("/incidents", response_model=ResponderQueueResponse)
async def responder_list_incidents(
    _responder: Annotated[User, Depends(require_roles(UserRole.RESPONDER, UserRole.ADMIN))],
    db: Annotated[AsyncSession, Depends(get_db_session)],
    status: IncidentStatus | None = None,
    priority: IncidentPriority | None = None,
    incident_type: IncidentType | None = None,
    q: str | None = None,
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
) -> ResponderQueueResponse:
    """List canonical incidents for authorized responders with filtering and pagination."""
    return await list_responder_incidents(
        db,
        status_filter=status,
        priority_filter=priority,
        type_filter=incident_type,
        q=q,
        page=page,
        page_size=page_size,
    )


@router.get("/incidents/{incident_id}", response_model=IncidentResponderResponse)
async def responder_get_incident(
    incident_id: str,
    _responder: Annotated[User, Depends(require_roles(UserRole.RESPONDER, UserRole.ADMIN))],
    db: Annotated[AsyncSession, Depends(get_db_session)],
) -> IncidentResponderResponse:
    """Load full operational detail and timeline for one incident."""
    incident = await get_responder_incident(db, incident_id)
    return to_responder_projection(incident)


@router.patch("/incidents/{incident_id}", response_model=IncidentResponderResponse)
async def responder_update_incident(
    incident_id: str,
    payload: ResponderIncidentUpdateRequest,
    responder: Annotated[User, Depends(require_roles(UserRole.RESPONDER, UserRole.ADMIN))],
    db: Annotated[AsyncSession, Depends(get_db_session)],
) -> IncidentResponderResponse:
    """Update incident priority and/or status with transition validation and optimistic locking."""
    incident = await update_responder_incident(
        db,
        incident_id=incident_id,
        responder=responder,
        payload=payload,
    )
    return to_responder_projection(incident)
