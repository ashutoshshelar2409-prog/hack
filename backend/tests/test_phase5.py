"""Tests for Phase 5 (Public shelters, nearest sorting, safety guidance, and contacts)."""

import asyncio
from collections.abc import AsyncGenerator
from pathlib import Path
from typing import Any

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

from app.core import auth as auth_module
from app.core.database import get_db_session
from app.main import app
from app.models import Base


@pytest.fixture
def phase5_client(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> TestClient:
    """Create an isolated TestClient with citizen, responder, and admin tokens."""
    db_path = tmp_path / "test_phase5.db"
    engine = create_async_engine(f"sqlite+aiosqlite:///{db_path}")
    session_factory = async_sessionmaker(bind=engine, class_=AsyncSession, expire_on_commit=False)

    async def _init_db() -> None:
        async with engine.begin() as conn:
            await conn.run_sync(Base.metadata.create_all)

    asyncio.run(_init_db())

    async def _override_db() -> AsyncGenerator[AsyncSession, None]:
        async with session_factory() as session:
            yield session

    def _mock_decode(token: str) -> dict[str, Any]:
        tokens: dict[str, dict[str, Any]] = {
            "citizen-token": {
                "sub": "clerk_cit_p5",
                "email": "cit_p5@example.com",
                "name": "Citizen P5",
            },
            "responder-token": {
                "sub": "clerk_resp_p5",
                "email": "resp_p5@example.com",
                "name": "Responder P5",
                "public_metadata": {"role": "RESPONDER"},
            },
            "admin-token": {
                "sub": "clerk_admin_p5",
                "email": "admin_p5@example.com",
                "name": "Admin P5",
                "public_metadata": {"role": "ADMIN"},
            },
        }
        if token in tokens:
            return tokens[token]
        raise auth_module.HTTPException(status_code=401, detail="Invalid token")

    monkeypatch.setattr(auth_module, "decode_clerk_token", _mock_decode)
    app.dependency_overrides[get_db_session] = _override_db

    with TestClient(app) as client:
        yield client

    app.dependency_overrides.clear()
    asyncio.run(engine.dispose())


def test_public_safety_read_and_admin_write_rbac(phase5_client: TestClient) -> None:
    cit_headers = {"Authorization": "Bearer citizen-token"}
    resp_headers = {"Authorization": "Bearer responder-token"}
    admin_headers = {"Authorization": "Bearer admin-token", "X-Admin-Key": "test-admin-key"}

    # Non-admins cannot create shelters, guidance, or contacts
    assert (
        phase5_client.post(
            "/api/v1/admin/shelters",
            headers=cit_headers,
            json={"name": "S1", "address": "123 Street"},
        ).status_code
        == 403
    )
    assert (
        phase5_client.post(
            "/api/v1/admin/shelters",
            headers=resp_headers,
            json={"name": "S1", "address": "123 Street"},
        ).status_code
        == 403
    )

    # Admin creates two shelters with coordinates
    s_far = phase5_client.post(
        "/api/v1/admin/shelters",
        headers=admin_headers,
        json={
            "name": "Far Shelter",
            "address": "999 Far Rd",
            "capacity": 200,
            "facilities": "Water, Food",
            "facility_tags": ["water", "food"],
            "contact_phone": "000-1111",
            "latitude": 28.70,
            "longitude": 77.30,
            "is_demo": True,
        },
    )
    s_near = phase5_client.post(
        "/api/v1/admin/shelters",
        headers=admin_headers,
        json={
            "name": "Near Shelter",
            "address": "100 Near Rd",
            "capacity": 100,
            "facilities": "Water, Medical, Wheelchair ramp",
            "facility_tags": ["water", "medical", "wheelchair"],
            "contact_phone": "000-2222",
            "latitude": 28.61,
            "longitude": 77.21,
            "is_demo": True,
        },
    )
    assert s_far.status_code == 201 and s_near.status_code == 201
    near_id = s_near.json()["id"]

    # Admin creates guidance and emergency contact
    g_flood = phase5_client.post(
        "/api/v1/admin/safety-guidance",
        headers=admin_headers,
        json={
            "disaster_type": "FLOOD",
            "title": "Flood Safety",
            "evacuation_instructions": "Move to higher ground.",
            "safety_guidelines": "Avoid floodwater.",
            "is_demo": True,
        },
    )
    assert g_flood.status_code == 201

    c_resp = phase5_client.post(
        "/api/v1/admin/emergency-contacts",
        headers=admin_headers,
        json={
            "label": "Emergency Line",
            "phone": "112",
            "category": "EMERGENCY",
            "is_demo": True,
        },
    )
    assert c_resp.status_code == 201

    # Public visitor (no auth) can browse shelters sorted by approximate distance
    shelters_near = phase5_client.get("/api/v1/shelters?near_lat=28.613&near_lng=77.209")
    assert shelters_near.status_code == 200
    s_list = shelters_near.json()
    assert len(s_list) == 2
    assert s_list[0]["name"] == "Near Shelter"
    assert s_list[0]["approx_distance_km"] < s_list[1]["approx_distance_km"]

    # Facility filter works
    med_shelters = phase5_client.get("/api/v1/shelters?facility=medical").json()
    assert len(med_shelters) == 1
    assert med_shelters[0]["id"] == near_id

    # Shelter detail works publicly
    detail = phase5_client.get(f"/api/v1/shelters/{near_id}")
    assert detail.status_code == 200
    assert detail.json()["capacity"] == 100

    # Guidance & contacts are publicly readable and filterable
    guidance = phase5_client.get("/api/v1/safety-guidance?disaster_type=FLOOD")
    assert guidance.status_code == 200
    assert len(guidance.json()) == 1

    contacts = phase5_client.get("/api/v1/emergency-contacts")
    assert contacts.status_code == 200
    assert len(contacts.json()) == 1
