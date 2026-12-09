"""Tests for Phase 4 (Resource directory, atomic assignment, concurrency, and release rule)."""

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
def phase4_client(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> TestClient:
    """Create an isolated TestClient with citizen, responder, and admin tokens."""
    db_path = tmp_path / "test_phase4.db"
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
                "sub": "clerk_cit_p4",
                "email": "cit_p4@example.com",
                "name": "Citizen P4",
            },
            "responder-token": {
                "sub": "clerk_resp_p4",
                "email": "resp_p4@example.com",
                "name": "Responder P4",
                "public_metadata": {"role": "RESPONDER"},
            },
            "admin-token": {
                "sub": "clerk_admin_p4",
                "email": "admin_p4@example.com",
                "name": "Admin P4",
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


def test_resource_endpoints_reject_unauthorized(phase4_client: TestClient) -> None:
    assert phase4_client.get("/api/v1/resources").status_code == 401

    cit_headers = {"Authorization": "Bearer citizen-token"}
    assert phase4_client.get("/api/v1/resources", headers=cit_headers).status_code == 403
    assert (
        phase4_client.post(
            "/api/v1/admin/resources",
            headers=cit_headers,
            json={"name": "Amb-1", "resource_type": "AMBULANCE"},
        ).status_code
        == 403
    )

    resp_headers = {"Authorization": "Bearer responder-token"}
    # Responder cannot create resources (Admin-only)
    assert (
        phase4_client.post(
            "/api/v1/admin/resources",
            headers=resp_headers,
            json={"name": "Amb-1", "resource_type": "AMBULANCE"},
        ).status_code
        == 403
    )


def test_atomic_assignment_double_allocation_and_release_rule(phase4_client: TestClient) -> None:
    admin_headers = {"Authorization": "Bearer admin-token", "X-Admin-Key": "test-admin-key"}
    resp_headers = {"Authorization": "Bearer responder-token"}

    # 1. Admin creates a resource
    res_create = phase4_client.post(
        "/api/v1/admin/resources",
        headers=admin_headers,
        json={
            "name": "Sample Ambulance A-1",
            "resource_type": "AMBULANCE",
            "location_text": "North Depot",
            "crew_size": 3,
            "is_demo": True,
        },
    )
    assert res_create.status_code == 201
    resource_id = res_create.json()["id"]
    assert res_create.json()["availability_status"] == "AVAILABLE"

    # 2. Citizen submits two incidents
    inc1 = phase4_client.post(
        "/api/v1/incidents",
        data={
            "incident_type": "ACCIDENT",
            "description": "Two-vehicle crash on Oak Avenue.",
            "location_text": "Oak Avenue & 5th",
        },
    )
    inc2 = phase4_client.post(
        "/api/v1/incidents",
        data={
            "incident_type": "MEDICAL",
            "description": "Medical emergency at West Station.",
            "location_text": "West Station",
        },
    )
    assert inc1.status_code == 201 and inc2.status_code == 201
    inc1_id = phase4_client.get("/api/v1/responder/incidents", headers=resp_headers).json()["items"][1]["id"]
    inc2_id = phase4_client.get("/api/v1/responder/incidents", headers=resp_headers).json()["items"][0]["id"]

    # 3. Responder assigns resource to incident 1
    assign1 = phase4_client.post(
        f"/api/v1/responder/incidents/{inc1_id}/assignments",
        headers=resp_headers,
        json={"resource_id": resource_id, "notes": "Dispatched from North Depot"},
    )
    assert assign1.status_code == 201
    assignment_id = assign1.json()["id"]
    assert assign1.json()["assignment_status"] == "ASSIGNED"

    # Verify resource availability synchronized to ASSIGNED
    res_list = phase4_client.get("/api/v1/resources", headers=resp_headers).json()
    assert res_list[0]["availability_status"] == "ASSIGNED"

    # 4. Double allocation attempt to incident 2 is rejected with 409 Conflict
    assign2 = phase4_client.post(
        f"/api/v1/responder/incidents/{inc2_id}/assignments",
        headers=resp_headers,
        json={"resource_id": resource_id},
    )
    assert assign2.status_code == 409

    # 5. Cannot force resource AVAILABLE while it has an active assignment
    force_avail = phase4_client.patch(
        f"/api/v1/resources/{resource_id}",
        headers=resp_headers,
        json={"availability_status": "AVAILABLE"},
    )
    assert force_avail.status_code == 409

    # 6. Progress assignment -> EN_ROUTE -> COMPLETED -> resource released to AVAILABLE
    en_route = phase4_client.patch(
        f"/api/v1/assignments/{assignment_id}",
        headers=resp_headers,
        json={"assignment_status": "EN_ROUTE"},
    )
    assert en_route.status_code == 200
    assert en_route.json()["assignment_status"] == "EN_ROUTE"

    completed = phase4_client.patch(
        f"/api/v1/assignments/{assignment_id}",
        headers=resp_headers,
        json={"assignment_status": "COMPLETED"},
    )
    assert completed.status_code == 200
    assert completed.json()["assignment_status"] == "COMPLETED"
    assert completed.json()["completed_at"] is not None

    res_after = phase4_client.get("/api/v1/resources", headers=resp_headers).json()
    assert res_after[0]["availability_status"] == "AVAILABLE"


def test_maintenance_resource_not_released_to_available_on_cancel(
    phase4_client: TestClient,
) -> None:
    admin_headers = {"Authorization": "Bearer admin-token", "X-Admin-Key": "test-admin-key"}
    resp_headers = {"Authorization": "Bearer responder-token"}

    res_id = phase4_client.post(
        "/api/v1/admin/resources",
        headers=admin_headers,
        json={"name": "Fire Truck F-2", "resource_type": "FIRE_TRUCK"},
    ).json()["id"]

    phase4_client.post(
        "/api/v1/incidents",
        data={
            "incident_type": "FIRE",
            "description": "Brush fire behind warehouse.",
            "location_text": "East Industrial Park",
        },
    )
    inc_id = phase4_client.get("/api/v1/responder/incidents", headers=resp_headers).json()["items"][0]["id"]

    assign_id = phase4_client.post(
        f"/api/v1/responder/incidents/{inc_id}/assignments",
        headers=resp_headers,
        json={"resource_id": res_id},
    ).json()["id"]

    # Mark resource MAINTENANCE while assigned
    maint = phase4_client.patch(
        f"/api/v1/resources/{res_id}",
        headers=resp_headers,
        json={"availability_status": "MAINTENANCE"},
    )
    assert maint.status_code == 200

    # Cancel assignment -> resource must stay MAINTENANCE, not become AVAILABLE
    cancel = phase4_client.patch(
        f"/api/v1/assignments/{assign_id}",
        headers=resp_headers,
        json={"assignment_status": "CANCELLED"},
    )
    assert cancel.status_code == 200

    res_after = phase4_client.get("/api/v1/resources", headers=resp_headers).json()
    assert res_after[0]["availability_status"] == "MAINTENANCE"
