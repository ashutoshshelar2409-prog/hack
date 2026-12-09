"""Geocoding service backed by public Nominatim with DB caching and 1 req/sec throttling."""

import asyncio
import hashlib
import json
import time

import httpx
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import get_settings
from app.models.extended import GeocodeCache

_NOMINATIM_LOCK = asyncio.Lock()
_LAST_NOMINATIM_CALL = 0.0


class GeocodeResult(BaseModel):
    display_name: str
    lat: float
    lng: float


async def _fetch_nominatim(url: str, params: dict[str, str]) -> list[dict] | dict:
    """Rate-limit live Nominatim calls to at most 1 request per second."""
    global _LAST_NOMINATIM_CALL
    settings = get_settings()
    headers = {"User-Agent": settings.nominatim_user_agent or "CrisisSafe/1.0"}

    async with _NOMINATIM_LOCK:
        elapsed = time.monotonic() - _LAST_NOMINATIM_CALL
        if elapsed < 1.05:
            await asyncio.sleep(1.05 - elapsed)
        async with httpx.AsyncClient(timeout=10.0) as client:
            resp = await client.get(url, params=params, headers=headers)
            _LAST_NOMINATIM_CALL = time.monotonic()
        resp.raise_for_status()
        return resp.json()


async def search_address(db: AsyncSession, query: str) -> list[GeocodeResult]:
    """Search addresses via Nominatim with GeocodeCache."""
    clean_q = query.strip()
    if len(clean_q) < 3:
        return []

    key = hashlib.sha256(f"search:{clean_q.lower()}".encode()).hexdigest()
    cached = (
        await db.execute(select(GeocodeCache).where(GeocodeCache.query_hash == key))
    ).scalar_one_or_none()
    if cached is not None:
        raw_list = json.loads(cached.result_json)
        return [GeocodeResult(**item) for item in raw_list]

    try:
        raw = await _fetch_nominatim(
            "https://nominatim.openstreetmap.org/search",
            {"q": clean_q, "format": "json", "limit": "5"},
        )
    except (httpx.HTTPError, ValueError):
        return []

    results = [
        GeocodeResult(
            display_name=str(item["display_name"]),
            lat=float(item["lat"]),
            lng=float(item["lon"]),
        )
        for item in (raw if isinstance(raw, list) else [])
        if "lat" in item and "lon" in item and "display_name" in item
    ]
    db.add(
        GeocodeCache(
            query_hash=key,
            query_text=clean_q[:500],
            result_json=json.dumps([r.model_dump() for r in results]),
        )
    )
    await db.commit()
    return results


async def reverse_geocode(db: AsyncSession, lat: float, lng: float) -> GeocodeResult | None:
    """Reverse geocode coordinates via Nominatim with GeocodeCache."""
    rounded_lat = round(lat, 5)
    rounded_lng = round(lng, 5)
    key = hashlib.sha256(f"reverse:{rounded_lat},{rounded_lng}".encode()).hexdigest()

    cached = (
        await db.execute(select(GeocodeCache).where(GeocodeCache.query_hash == key))
    ).scalar_one_or_none()
    if cached is not None:
        data = json.loads(cached.result_json)
        return GeocodeResult(**data) if data else None

    try:
        raw = await _fetch_nominatim(
            "https://nominatim.openstreetmap.org/reverse",
            {"lat": str(rounded_lat), "lon": str(rounded_lng), "format": "json"},
        )
    except (httpx.HTTPError, ValueError):
        return None

    if not isinstance(raw, dict) or "display_name" not in raw:
        return None

    result = GeocodeResult(
        display_name=str(raw["display_name"]),
        lat=rounded_lat,
        lng=rounded_lng,
    )
    db.add(
        GeocodeCache(
            query_hash=key,
            query_text=f"{rounded_lat},{rounded_lng}",
            result_json=json.dumps(result.model_dump()),
        )
    )
    await db.commit()
    return result
