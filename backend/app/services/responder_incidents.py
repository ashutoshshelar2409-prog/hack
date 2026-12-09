"""Responder operational service: queue filtering, status transitions, and optimistic locking."""

from datetime import datetime

from fastapi import HTTPException, status
from pydantic import BaseModel, Field
from sqlalchemy import func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.models.audit import AuditEvent
from app.models.enums import IncidentPriority, IncidentStatus, IncidentType
from app.models.incident import Incident, IncidentEvent
from app.models.user import User
from app.services.notifications import notify_responders_critical_incident

ALLOWED_STATUS_TRANSITIONS: dict[IncidentStatus, set[IncidentStatus]] = {
    IncidentStatus.SUBMITTED: {IncidentStatus.UNDER_REVIEW, IncidentStatus.ACKNOWLEDGED},
    IncidentStatus.UNDER_REVIEW: {
        IncidentStatus.ACKNOWLEDGED,
        IncidentStatus.IN_PROGRESS,
        IncidentStatus.RESOLVED,
    },
    IncidentStatus.ACKNOWLEDGED: {IncidentStatus.IN_PROGRESS, IncidentStatus.RESOLVED},
    IncidentStatus.IN_PROGRESS: {IncidentStatus.RESOLVED},
    IncidentStatus.RESOLVED: {IncidentStatus.CLOSED, IncidentStatus.IN_PROGRESS},
    IncidentStatus.CLOSED: set(),
}


class IncidentEventDetail(BaseModel):
    id: str
    event_type: str
    actor_id: str | None
    from_value: str | None
    to_value: str | None
    public_visible: bool
    created_at: datetime


class IncidentResponderResponse(BaseModel):
    """Operational projection for authorized responders and admins."""

    id: str
    reference: str
    incident_type: str
    description: str
    location_text: str
    latitude: float | None
    longitude: float | None
    location_accuracy_m: float | None
    location_source: str
    priority: str
    status: str
    reviewed_by: str | None
    version: int
    has_attachment: bool
    is_demo: bool
    created_at: datetime
    updated_at: datetime
    events: list[IncidentEventDetail] = Field(default_factory=list)


class ResponderQueueResponse(BaseModel):
    items: list[IncidentResponderResponse]
    total: int
    page: int
    page_size: int


class ResponderIncidentUpdateRequest(BaseModel):
    priority: IncidentPriority | None = None
    status: IncidentStatus | None = None
    version: int = Field(ge=1)


def to_responder_projection(incident: Incident) -> IncidentResponderResponse:
    """Map canonical Incident ORM object to operational responder DTO."""
    return IncidentResponderResponse(
        id=incident.id,
        reference=incident.reference,
        incident_type=incident.incident_type,
        description=incident.description,
        location_text=incident.location_text,
        latitude=incident.latitude,
        longitude=incident.longitude,
        location_accuracy_m=incident.location_accuracy_m,
        location_source=incident.location_source,
        priority=incident.priority,
        status=incident.status,
        reviewed_by=incident.reviewed_by,
        version=incident.version,
        has_attachment=len(incident.attachments) > 0,
        is_demo=incident.is_demo,
        created_at=incident.created_at,
        updated_at=incident.updated_at,
        events=[
            IncidentEventDetail(
                id=ev.id,
                event_type=ev.event_type,
                actor_id=ev.actor_id,
                from_value=ev.from_value,
                to_value=ev.to_value,
                public_visible=ev.public_visible,
                created_at=ev.created_at,
            )
            for ev in incident.events
        ],
    )


async def list_responder_incidents(
    db: AsyncSession,
    *,
    status_filter: IncidentStatus | None = None,
    priority_filter: IncidentPriority | None = None,
    type_filter: IncidentType | None = None,
    q: str | None = None,
    page: int = 1,
    page_size: int = 20,
) -> ResponderQueueResponse:
    """Query the canonical incident queue with filtering and pagination."""
    filters = []
    if status_filter is not None:
        filters.append(Incident.status == status_filter.value)
    if priority_filter is not None:
        filters.append(Incident.priority == priority_filter.value)
    if type_filter is not None:
        filters.append(Incident.incident_type == type_filter.value)
    if q and q.strip():
        pattern = f"%{q.strip()}%"
        filters.append(
            or_(
                Incident.reference.ilike(pattern),
                Incident.description.ilike(pattern),
                Incident.location_text.ilike(pattern),
            )
        )

    count_stmt = select(func.count(Incident.id)).where(*filters)
    total = (await db.execute(count_stmt)).scalar_one()

    offset = (page - 1) * page_size
    list_stmt = (
        select(Incident)
        .options(selectinload(Incident.attachments), selectinload(Incident.events))
        .where(*filters)
        .order_by(Incident.created_at.desc())
        .offset(offset)
        .limit(page_size)
    )
    items = list((await db.execute(list_stmt)).scalars().all())
    return ResponderQueueResponse(
        items=[to_responder_projection(item) for item in items],
        total=total,
        page=page,
        page_size=page_size,
    )


async def get_responder_incident(db: AsyncSession, incident_id: str) -> Incident:
    """Fetch one incident by ID for responder review."""
    res = await db.execute(
        select(Incident)
        .options(selectinload(Incident.attachments), selectinload(Incident.events))
        .where(Incident.id == incident_id)
    )
    incident = res.scalar_one_or_none()
    if incident is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Incident not found.")
    return incident


async def update_responder_incident(
    db: AsyncSession,
    *,
    incident_id: str,
    responder: User,
    payload: ResponderIncidentUpdateRequest,
) -> Incident:
    """Validate optimistic version and status transitions, then persist audited updates."""
    if payload.priority is None and payload.status is None:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Provide at least one field to update (priority or status).",
        )

    incident = await get_responder_incident(db, incident_id)

    if incident.version != payload.version:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Incident was modified by another responder. Refresh and try again.",
        )

    changes: list[str] = []

    if payload.priority is not None and payload.priority.value != incident.priority:
        old_priority = incident.priority
        incident.priority = payload.priority.value
        db.add(
            IncidentEvent(
                incident_id=incident.id,
                event_type="PRIORITY_CHANGED",
                actor_id=responder.id,
                from_value=old_priority,
                to_value=incident.priority,
                public_visible=False,
            )
        )
        changes.append(f"priority: {old_priority} -> {incident.priority}")
        if incident.priority == IncidentPriority.CRITICAL.value:
            await notify_responders_critical_incident(db, incident)

    if payload.status is not None and payload.status.value != incident.status:
        current_status = IncidentStatus(incident.status)
        allowed = ALLOWED_STATUS_TRANSITIONS.get(current_status, set())
        if payload.status not in allowed:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail=f"Transition from {current_status.value} to {payload.status.value} is not allowed.",
            )
        old_status = incident.status
        incident.status = payload.status.value
        db.add(
            IncidentEvent(
                incident_id=incident.id,
                event_type="STATUS_CHANGED",
                actor_id=responder.id,
                from_value=old_status,
                to_value=incident.status,
                public_visible=True,
            )
        )
        changes.append(f"status: {old_status} -> {incident.status}")

    incident.reviewed_by = responder.id
    incident.version += 1

    if changes:
        db.add(
            AuditEvent(
                actor_id=responder.id,
                entity_type="INCIDENT",
                entity_id=incident.id,
                action="INCIDENT_UPDATED",
                change_summary="; ".join(changes),
            )
        )

    await db.commit()
    return await get_responder_incident(db, incident.id)
