"""Public safety & evacuation API routes (Module 3 — Phase 5)."""

from typing import Annotated

from fastapi import APIRouter, Depends, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.auth import require_roles
from app.core.database import get_db_session
from app.models.enums import UserRole
from app.models.user import User
from app.services.safety import (
    EmergencyContactCreateRequest,
    EmergencyContactResponse,
    SafetyGuidanceCreateRequest,
    SafetyGuidanceResponse,
    ShelterCreateRequest,
    ShelterResponse,
    create_emergency_contact,
    create_safety_guidance,
    create_shelter,
    get_shelter,
    list_emergency_contacts,
    list_safety_guidance,
    list_shelters,
)

router = APIRouter(prefix="/api/v1", tags=["safety"])


@router.get("/shelters", response_model=list[ShelterResponse])
async def public_list_shelters(
    db: Annotated[AsyncSession, Depends(get_db_session)],
    facility: str | None = None,
    status_filter: str | None = None,
    near_lat: float | None = None,
    near_lng: float | None = None,
) -> list[ShelterResponse]:
    """List active emergency shelters (public, no login required)."""
    return await list_shelters(
        db,
        facility=facility,
        status_filter=status_filter,
        near_lat=near_lat,
        near_lng=near_lng,
    )


@router.get("/shelters/{shelter_id}", response_model=ShelterResponse)
async def public_get_shelter(
    shelter_id: str,
    db: Annotated[AsyncSession, Depends(get_db_session)],
) -> ShelterResponse:
    """Get details for one active shelter (public)."""
    return await get_shelter(db, shelter_id)


@router.get("/safety-guidance", response_model=list[SafetyGuidanceResponse])
async def public_list_safety_guidance(
    db: Annotated[AsyncSession, Depends(get_db_session)],
    disaster_type: str | None = None,
    language: str = "en",
) -> list[SafetyGuidanceResponse]:
    """List disaster-specific evacuation and safety guidance (public)."""
    items = await list_safety_guidance(db, disaster_type=disaster_type, language=language)
    return [
        SafetyGuidanceResponse(
            id=g.id,
            disaster_type=g.disaster_type,
            title=g.title,
            evacuation_instructions=g.evacuation_instructions,
            safety_guidelines=g.safety_guidelines,
            emergency_contacts=g.emergency_contacts,
            language=g.language,
            source_reference=g.source_reference,
            reviewed_at=g.reviewed_at,
            is_demo=g.is_demo,
        )
        for g in items
    ]


@router.get("/emergency-contacts", response_model=list[EmergencyContactResponse])
async def public_list_emergency_contacts(
    db: Annotated[AsyncSession, Depends(get_db_session)],
    category: str | None = None,
) -> list[EmergencyContactResponse]:
    """List verified emergency contacts (public)."""
    items = await list_emergency_contacts(db, category=category)
    return [
        EmergencyContactResponse(
            id=c.id,
            label=c.label,
            phone=c.phone,
            category=c.category,
            region=c.region,
            verified_by=c.verified_by,
            verified_at=c.verified_at,
            is_demo=c.is_demo,
        )
        for c in items
    ]


@router.post(
    "/admin/shelters",
    response_model=ShelterResponse,
    status_code=status.HTTP_201_CREATED,
)
async def admin_create_shelter(
    payload: ShelterCreateRequest,
    admin_user: Annotated[User, Depends(require_roles(UserRole.ADMIN))],
    db: Annotated[AsyncSession, Depends(get_db_session)],
) -> ShelterResponse:
    """Create a shelter record (Admin-only)."""
    return await create_shelter(db, admin=admin_user, payload=payload)


@router.post(
    "/admin/safety-guidance",
    response_model=SafetyGuidanceResponse,
    status_code=status.HTTP_201_CREATED,
)
async def admin_create_guidance(
    payload: SafetyGuidanceCreateRequest,
    admin_user: Annotated[User, Depends(require_roles(UserRole.ADMIN))],
    db: Annotated[AsyncSession, Depends(get_db_session)],
) -> SafetyGuidanceResponse:
    """Create a safety guidance record (Admin-only)."""
    g = await create_safety_guidance(db, admin=admin_user, payload=payload)
    return SafetyGuidanceResponse(
        id=g.id,
        disaster_type=g.disaster_type,
        title=g.title,
        evacuation_instructions=g.evacuation_instructions,
        safety_guidelines=g.safety_guidelines,
        emergency_contacts=g.emergency_contacts,
        language=g.language,
        source_reference=g.source_reference,
        reviewed_at=g.reviewed_at,
        is_demo=g.is_demo,
    )


@router.post(
    "/admin/emergency-contacts",
    response_model=EmergencyContactResponse,
    status_code=status.HTTP_201_CREATED,
)
async def admin_create_contact(
    payload: EmergencyContactCreateRequest,
    admin_user: Annotated[User, Depends(require_roles(UserRole.ADMIN))],
    db: Annotated[AsyncSession, Depends(get_db_session)],
) -> EmergencyContactResponse:
    """Create an emergency contact record (Admin-only)."""
    c = await create_emergency_contact(db, admin=admin_user, payload=payload)
    return EmergencyContactResponse(
        id=c.id,
        label=c.label,
        phone=c.phone,
        category=c.category,
        region=c.region,
        verified_by=c.verified_by,
        verified_at=c.verified_at,
        is_demo=c.is_demo,
    )
