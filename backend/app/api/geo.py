"""Geo, Nominatim proxy, and map marker endpoints (Phase 6)."""

from typing import Annotated

from fastapi import APIRouter, Depends, Query
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.auth import require_roles
from app.core.database import get_db_session
from app.models.enums import UserRole
from app.models.incident import Incident
from app.models.safety import Shelter
from app.models.user import User
from app.services.geo import GeocodeResult, reverse_geocode, search_address

router = APIRouter(prefix="/api/v1", tags=["geo"])


class MapMarkerResponse(BaseModel):
    id: str
    label: str
    subtitle: str
    lat: float
    lng: float
    category: str
    priority: str | None = None
    status: str | None = None


@router.get("/geo/search", response_model=list[GeocodeResult])
async def geo_search(
    db: Annotated[AsyncSession, Depends(get_db_session)],
    q: str = Query(..., min_length=3, max_length=200),
) -> list[GeocodeResult]:
    """Search addresses via cached public Nominatim."""
    return await search_address(db, q)


@router.get("/geo/reverse", response_model=GeocodeResult | None)
async def geo_reverse(
    db: Annotated[AsyncSession, Depends(get_db_session)],
    lat: float = Query(..., ge=-90, le=90),
    lng: float = Query(..., ge=-180, le=180),
) -> GeocodeResult | None:
    """Reverse geocode coordinates via cached public Nominatim."""
    return await reverse_geocode(db, lat, lng)


@router.get("/map/shelters", response_model=list[MapMarkerResponse])
async def public_map_shelters(
    db: Annotated[AsyncSession, Depends(get_db_session)],
) -> list[MapMarkerResponse]:
    """Return active shelters with coordinates for the public Leaflet map."""
    stmt = select(Shelter).where(
        Shelter.is_active.is_(True),
        Shelter.latitude.is_not(None),
        Shelter.longitude.is_not(None),
    )
    shelters = list((await db.execute(stmt)).scalars().all())
    return [
        MapMarkerResponse(
            id=s.id,
            label=s.name,
            subtitle=s.address,
            lat=s.latitude or 0.0,
            lng=s.longitude or 0.0,
            category="SHELTER",
            status=s.status,
        )
        for s in shelters
    ]


@router.get("/responder/map/incidents", response_model=list[MapMarkerResponse])
async def responder_map_incidents(
    _responder: Annotated[User, Depends(require_roles(UserRole.RESPONDER, UserRole.ADMIN))],
    db: Annotated[AsyncSession, Depends(get_db_session)],
) -> list[MapMarkerResponse]:
    """Return incidents with coordinates for the responder Leaflet map."""
    stmt = select(Incident).where(
        Incident.latitude.is_not(None),
        Incident.longitude.is_not(None),
    )
    incidents = list((await db.execute(stmt)).scalars().all())
    return [
        MapMarkerResponse(
            id=inc.id,
            label=f"{inc.reference} ({inc.incident_type})",
            subtitle=inc.location_text,
            lat=inc.latitude or 0.0,
            lng=inc.longitude or 0.0,
            category=inc.incident_type,
            priority=inc.priority,
            status=inc.status,
        )
        for inc in incidents
    ]
