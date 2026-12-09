"""Public safety service: shelters, approximate distance sorting, guidance, and contacts."""

import math
import uuid
from datetime import UTC, datetime

from fastapi import HTTPException, status
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.audit import AuditEvent
from app.models.safety import EmergencyContact, SafetyGuidance, Shelter
from app.models.user import User


def _haversine_km(lat1: float, lng1: float, lat2: float, lng2: float) -> float:
    """Compute approximate straight-line distance in kilometers."""
    radius_km = 6371.0
    d_lat = math.radians(lat2 - lat1)
    d_lng = math.radians(lng2 - lng1)
    a = (
        math.sin(d_lat / 2) ** 2
        + math.cos(math.radians(lat1))
        * math.cos(math.radians(lat2))
        * math.sin(d_lng / 2) ** 2
    )
    return round(radius_km * 2 * math.atan2(math.sqrt(a), math.sqrt(1 - a)), 2)


class ShelterResponse(BaseModel):
    id: str
    name: str
    address: str
    capacity: int | None
    facilities: str
    facility_tags: list[str]
    contact_name: str | None
    contact_phone: str | None
    latitude: float | None
    longitude: float | None
    status: str
    accessibility_notes: str | None
    opening_hours_text: str | None
    is_active: bool
    is_demo: bool
    updated_at: datetime
    approx_distance_km: float | None = None


class ShelterCreateRequest(BaseModel):
    name: str = Field(min_length=2, max_length=160)
    address: str = Field(min_length=5, max_length=500)
    capacity: int | None = Field(default=None, ge=1)
    facilities: str = Field(default="", max_length=1000)
    facility_tags: list[str] = Field(default_factory=list)
    contact_name: str | None = Field(default=None, max_length=120)
    contact_phone: str | None = Field(default=None, max_length=64)
    latitude: float | None = None
    longitude: float | None = None
    status: str = Field(default="OPEN", max_length=24)
    accessibility_notes: str | None = Field(default=None, max_length=500)
    opening_hours_text: str | None = Field(default=None, max_length=255)
    is_demo: bool = False


class SafetyGuidanceResponse(BaseModel):
    id: str
    disaster_type: str
    title: str
    evacuation_instructions: str
    safety_guidelines: str
    emergency_contacts: str
    language: str
    source_reference: str | None
    reviewed_at: datetime | None
    is_demo: bool


class SafetyGuidanceCreateRequest(BaseModel):
    disaster_type: str = Field(min_length=2, max_length=32)
    title: str = Field(min_length=3, max_length=200)
    evacuation_instructions: str = Field(min_length=5)
    safety_guidelines: str = Field(min_length=5)
    emergency_contacts: str = ""
    language: str = "en"
    source_reference: str | None = Field(default=None, max_length=255)
    is_demo: bool = False


class EmergencyContactResponse(BaseModel):
    id: str
    label: str
    phone: str
    category: str
    region: str
    verified_by: str | None
    verified_at: datetime | None
    is_demo: bool


class EmergencyContactCreateRequest(BaseModel):
    label: str = Field(min_length=2, max_length=120)
    phone: str = Field(min_length=2, max_length=64)
    category: str = Field(min_length=2, max_length=48)
    region: str = Field(default="General", max_length=120)
    verified_by: str | None = Field(default=None, max_length=120)
    is_demo: bool = False


def to_shelter_response(
    shelter: Shelter, approx_distance_km: float | None = None
) -> ShelterResponse:
    tags = [t.strip() for t in shelter.facility_tags.split(",") if t.strip()]
    return ShelterResponse(
        id=shelter.id,
        name=shelter.name,
        address=shelter.address,
        capacity=shelter.capacity,
        facilities=shelter.facilities,
        facility_tags=tags,
        contact_name=shelter.contact_name,
        contact_phone=shelter.contact_phone,
        latitude=shelter.latitude,
        longitude=shelter.longitude,
        status=shelter.status,
        accessibility_notes=shelter.accessibility_notes,
        opening_hours_text=shelter.opening_hours_text,
        is_active=shelter.is_active,
        is_demo=shelter.is_demo,
        updated_at=shelter.updated_at,
        approx_distance_km=approx_distance_km,
    )


async def list_shelters(
    db: AsyncSession,
    *,
    facility: str | None = None,
    status_filter: str | None = None,
    near_lat: float | None = None,
    near_lng: float | None = None,
) -> list[ShelterResponse]:
    """List active public shelters, optionally filtered and sorted by approx distance."""
    stmt = select(Shelter).where(Shelter.is_active.is_(True))
    if status_filter:
        stmt = stmt.where(Shelter.status == status_filter.strip().upper())

    shelters = list((await db.execute(stmt.order_by(Shelter.name.asc()))).scalars().all())

    if facility and facility.strip():
        needle = facility.strip().lower()
        shelters = [
            s
            for s in shelters
            if needle in s.facility_tags.lower() or needle in s.facilities.lower()
        ]

    results: list[ShelterResponse] = []
    for shelter in shelters:
        dist: float | None = None
        if (
            near_lat is not None
            and near_lng is not None
            and shelter.latitude is not None
            and shelter.longitude is not None
        ):
            dist = _haversine_km(near_lat, near_lng, shelter.latitude, shelter.longitude)
        results.append(to_shelter_response(shelter, approx_distance_km=dist))

    if near_lat is not None and near_lng is not None:
        results.sort(
            key=lambda item: (item.approx_distance_km is None, item.approx_distance_km or 0.0)
        )

    return results


async def get_shelter(db: AsyncSession, shelter_id: str) -> ShelterResponse:
    """Fetch one active shelter by ID."""
    res = await db.execute(
        select(Shelter).where(Shelter.id == shelter_id, Shelter.is_active.is_(True))
    )
    shelter = res.scalar_one_or_none()
    if shelter is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Shelter not found.")
    return to_shelter_response(shelter)


async def create_shelter(
    db: AsyncSession, *, admin: User, payload: ShelterCreateRequest
) -> ShelterResponse:
    """Create a shelter record (Admin-only, audited)."""
    shelter = Shelter(
        id=str(uuid.uuid4()),
        name=payload.name.strip(),
        address=payload.address.strip(),
        capacity=payload.capacity,
        facilities=payload.facilities.strip(),
        facility_tags=",".join(t.strip().lower() for t in payload.facility_tags if t.strip()),
        contact_name=payload.contact_name.strip() if payload.contact_name else None,
        contact_phone=payload.contact_phone.strip() if payload.contact_phone else None,
        latitude=payload.latitude,
        longitude=payload.longitude,
        status=payload.status.strip().upper(),
        accessibility_notes=(
            payload.accessibility_notes.strip() if payload.accessibility_notes else None
        ),
        opening_hours_text=payload.opening_hours_text.strip() if payload.opening_hours_text else None,
        is_active=True,
        is_demo=payload.is_demo,
    )
    db.add(shelter)
    db.add(
        AuditEvent(
            actor_id=admin.id,
            entity_type="SHELTER",
            entity_id=shelter.id,
            action="SHELTER_CREATED",
            change_summary=f"Created shelter '{shelter.name}'",
        )
    )
    await db.commit()
    await db.refresh(shelter)
    return to_shelter_response(shelter)


async def list_safety_guidance(
    db: AsyncSession, *, disaster_type: str | None = None, language: str = "en"
) -> list[SafetyGuidance]:
    """List disaster-specific safety guidance."""
    stmt = select(SafetyGuidance).where(SafetyGuidance.language == language)
    if disaster_type and disaster_type.strip():
        stmt = stmt.where(SafetyGuidance.disaster_type == disaster_type.strip().upper())
    return list((await db.execute(stmt.order_by(SafetyGuidance.disaster_type.asc()))).scalars().all())


async def create_safety_guidance(
    db: AsyncSession, *, admin: User, payload: SafetyGuidanceCreateRequest
) -> SafetyGuidance:
    """Create a disaster guidance entry (Admin-only, audited)."""
    guidance = SafetyGuidance(
        id=str(uuid.uuid4()),
        disaster_type=payload.disaster_type.strip().upper(),
        title=payload.title.strip(),
        evacuation_instructions=payload.evacuation_instructions.strip(),
        safety_guidelines=payload.safety_guidelines.strip(),
        emergency_contacts=payload.emergency_contacts.strip(),
        language=payload.language.strip().lower(),
        source_reference=payload.source_reference.strip() if payload.source_reference else None,
        reviewed_at=datetime.now(UTC),
        is_demo=payload.is_demo,
    )
    db.add(guidance)
    db.add(
        AuditEvent(
            actor_id=admin.id,
            entity_type="SAFETY_GUIDANCE",
            entity_id=guidance.id,
            action="GUIDANCE_CREATED",
            change_summary=f"Created guidance '{guidance.title}' ({guidance.disaster_type})",
        )
    )
    await db.commit()
    await db.refresh(guidance)
    return guidance


async def list_emergency_contacts(
    db: AsyncSession, *, category: str | None = None
) -> list[EmergencyContact]:
    """List emergency contacts."""
    stmt = select(EmergencyContact)
    if category and category.strip():
        stmt = stmt.where(EmergencyContact.category == category.strip().upper())
    return list((await db.execute(stmt.order_by(EmergencyContact.label.asc()))).scalars().all())


async def create_emergency_contact(
    db: AsyncSession, *, admin: User, payload: EmergencyContactCreateRequest
) -> EmergencyContact:
    """Create an emergency contact entry (Admin-only, audited)."""
    contact = EmergencyContact(
        id=str(uuid.uuid4()),
        label=payload.label.strip(),
        phone=payload.phone.strip(),
        category=payload.category.strip().upper(),
        region=payload.region.strip(),
        verified_by=payload.verified_by.strip() if payload.verified_by else None,
        verified_at=datetime.now(UTC) if payload.verified_by else None,
        is_demo=payload.is_demo,
    )
    db.add(contact)
    db.add(
        AuditEvent(
            actor_id=admin.id,
            entity_type="EMERGENCY_CONTACT",
            entity_id=contact.id,
            action="CONTACT_CREATED",
            change_summary=f"Created contact '{contact.label}'",
        )
    )
    await db.commit()
    await db.refresh(contact)
    return contact
