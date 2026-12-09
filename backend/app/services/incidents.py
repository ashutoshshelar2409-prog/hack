"""Incident domain service: canonical creation, idempotency, and privacy-safe projections."""

import secrets
import uuid
from datetime import datetime

from fastapi import HTTPException, UploadFile, status
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.models.audit import AuditEvent
from app.models.enums import IncidentPriority, IncidentStatus, IncidentType, LocationSource
from app.models.incident import Incident, IncidentAttachment, IncidentEvent, IncidentVote
from app.models.user import User
from app.services.ai_advisory import run_incident_ai_advisory
from app.services.storage import validate_and_store_image


class IncidentEventPublic(BaseModel):
    event_type: str
    from_value: str | None
    to_value: str | None
    created_at: datetime


class IncidentPublicResponse(BaseModel):
    """Privacy-safe public/citizen tracking projection (no reporter PII or storage keys)."""

    reference: str
    incident_type: str
    description: str
    location_text: str
    location_source: str
    priority: str
    status: str
    has_attachment: bool
    created_at: datetime
    updated_at: datetime
    events: list[IncidentEventPublic] = Field(default_factory=list)


def _generate_reference() -> str:
    return f"INC-{secrets.token_hex(4).upper()}"


def to_public_projection(incident: Incident) -> IncidentPublicResponse:
    """Map canonical Incident ORM object to privacy-safe public DTO."""
    public_events = [
        IncidentEventPublic(
            event_type=ev.event_type,
            from_value=ev.from_value,
            to_value=ev.to_value,
            created_at=ev.created_at,
        )
        for ev in incident.events
        if ev.public_visible
    ]
    return IncidentPublicResponse(
        reference=incident.reference,
        incident_type=incident.incident_type,
        description=incident.description,
        location_text=incident.location_text,
        location_source=incident.location_source,
        priority=incident.priority,
        status=incident.status,
        has_attachment=len(incident.attachments) > 0,
        created_at=incident.created_at,
        updated_at=incident.updated_at,
        events=public_events,
    )


async def create_incident(
    db: AsyncSession,
    *,
    incident_type: IncidentType,
    description: str,
    location_text: str,
    latitude: float | None = None,
    longitude: float | None = None,
    location_accuracy_m: float | None = None,
    location_source: LocationSource = LocationSource.TEXT,
    idempotency_key: str | None = None,
    reporter: User | None = None,
    image: UploadFile | None = None,
) -> Incident:
    """Validate, deduplicate, optionally store image, and persist one canonical Incident."""
    clean_desc = description.strip()
    clean_loc = location_text.strip()
    if len(clean_desc) < 5:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Description must be at least 5 characters.",
        )
    if len(clean_desc) > 2000:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Description must not exceed 2000 characters.",
        )
    if len(clean_loc) < 3:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Location must be at least 3 characters.",
        )

    clean_idem = idempotency_key.strip() if idempotency_key else None
    if clean_idem:
        existing_res = await db.execute(
            select(Incident)
            .options(selectinload(Incident.attachments), selectinload(Incident.events))
            .where(Incident.idempotency_key == clean_idem)
        )
        existing = existing_res.scalar_one_or_none()
        if existing is not None:
            return existing

    incident_id = str(uuid.uuid4())
    stored_attachment = None
    if image is not None and image.filename:
        stored_attachment = await validate_and_store_image(image, incident_id)

    incident = Incident(
        id=incident_id,
        reference=_generate_reference(),
        reporter_id=reporter.id if reporter else None,
        incident_type=incident_type.value,
        description=clean_desc,
        location_text=clean_loc,
        latitude=latitude,
        longitude=longitude,
        location_accuracy_m=location_accuracy_m,
        location_source=location_source.value,
        priority=IncidentPriority.MEDIUM.value,
        status=IncidentStatus.SUBMITTED.value,
        idempotency_key=clean_idem,
    )
    db.add(incident)

    if stored_attachment is not None:
        db.add(
            IncidentAttachment(
                incident_id=incident_id,
                storage_key=stored_attachment.storage_key,
                mime_type=stored_attachment.mime_type,
                size_bytes=stored_attachment.size_bytes,
            )
        )

    db.add(
        IncidentEvent(
            incident_id=incident_id,
            event_type="SUBMITTED",
            actor_id=reporter.id if reporter else None,
            from_value=None,
            to_value=IncidentStatus.SUBMITTED.value,
            public_visible=True,
        )
    )
    db.add(
        AuditEvent(
            actor_id=reporter.id if reporter else None,
            entity_type="INCIDENT",
            entity_id=incident_id,
            action="INCIDENT_SUBMITTED",
            change_summary=f"Created {incident.reference} ({incident.incident_type})",
        )
    )

    await db.commit()

    refreshed = await db.execute(
        select(Incident)
        .options(selectinload(Incident.attachments), selectinload(Incident.events))
        .where(Incident.id == incident_id)
    )
    created_incident = refreshed.scalar_one()
    await run_incident_ai_advisory(db, created_incident)
    return created_incident


async def get_incident_by_reference(db: AsyncSession, reference: str) -> Incident:
    """Fetch an incident by its public reference or raise 404."""
    result = await db.execute(
        select(Incident)
        .options(selectinload(Incident.attachments), selectinload(Incident.events))
        .where(Incident.reference == reference.strip().upper())
    )
    incident = result.scalar_one_or_none()
    if incident is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Incident not found.",
        )
    return incident


async def list_incidents_for_reporter(
    db: AsyncSession, reporter_id: str
) -> list[Incident]:
    """List incidents submitted by a specific authenticated citizen."""
    result = await db.execute(
        select(Incident)
        .options(selectinload(Incident.attachments), selectinload(Incident.events))
        .where(Incident.reporter_id == reporter_id)
        .order_by(Incident.created_at.desc())
    )
    return list(result.scalars().all())


class PublicFeedIncident(BaseModel):
    """Privacy-safe public incident card with community real/fake vote counts."""

    reference: str
    incident_type: str
    description: str
    location_text: str
    priority: str
    status: str
    is_demo: bool
    created_at: datetime
    real_votes: int
    fake_votes: int


class VoteRequest(BaseModel):
    vote: str = Field(pattern="^(REAL|FAKE)$")
    voter_key: str | None = Field(default=None, max_length=128)


class VoteResponse(BaseModel):
    reference: str
    real_votes: int
    fake_votes: int
    user_vote: str


async def list_public_incident_feed(
    db: AsyncSession, *, limit: int = 12
) -> list[PublicFeedIncident]:
    """Return recent privacy-safe incidents with community vote counts."""
    incidents = list(
        (await db.execute(select(Incident).order_by(Incident.created_at.desc()).limit(limit)))
        .scalars()
        .all()
    )
    if not incidents:
        return []

    inc_ids = [inc.id for inc in incidents]
    votes = list(
        (await db.execute(select(IncidentVote).where(IncidentVote.incident_id.in_(inc_ids))))
        .scalars()
        .all()
    )

    counts: dict[str, dict[str, int]] = {i: {"REAL": 0, "FAKE": 0} for i in inc_ids}
    for v in votes:
        if v.vote in ("REAL", "FAKE"):
            counts[v.incident_id][v.vote] += 1

    return [
        PublicFeedIncident(
            reference=inc.reference,
            incident_type=inc.incident_type,
            description=inc.description,
            location_text=inc.location_text,
            priority=inc.priority,
            status=inc.status,
            is_demo=inc.is_demo,
            created_at=inc.created_at,
            real_votes=counts[inc.id]["REAL"],
            fake_votes=counts[inc.id]["FAKE"],
        )
        for inc in incidents
    ]


async def cast_incident_vote(
    db: AsyncSession,
    *,
    reference: str,
    vote: str,
    voter_key: str,
) -> VoteResponse:
    """Upsert a community REAL/FAKE vote for an incident and return updated counts."""
    incident = await get_incident_by_reference(db, reference)
    clean_key = voter_key.strip()[:128]
    if not clean_key:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Voter identifier is required.",
        )

    existing = (
        await db.execute(
            select(IncidentVote).where(
                IncidentVote.incident_id == incident.id,
                IncidentVote.voter_key == clean_key,
            )
        )
    ).scalar_one_or_none()

    if existing is None:
        db.add(
            IncidentVote(
                incident_id=incident.id,
                voter_key=clean_key,
                vote=vote,
            )
        )
    else:
        existing.vote = vote

    await db.commit()

    all_votes = list(
        (await db.execute(select(IncidentVote).where(IncidentVote.incident_id == incident.id)))
        .scalars()
        .all()
    )
    real_count = sum(1 for v in all_votes if v.vote == "REAL")
    fake_count = sum(1 for v in all_votes if v.vote == "FAKE")

    return VoteResponse(
        reference=incident.reference,
        real_votes=real_count,
        fake_votes=fake_count,
        user_vote=vote,
    )
