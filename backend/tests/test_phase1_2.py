"""Tests for Phase 1 (Clerk RBAC, user sync, audit) and Phase 2 (Incident reporting & tracking)."""

from collections.abc import AsyncGenerator
from pathlib import Path
from typing import Any

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

from app.core import auth as auth_module
from app.core.database import get_db_session
from app.main import app
from app.models import AuditEvent, Base
from app.models.enums import UserRole


@pytest.fixture
def test_client(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> TestClient:
    """Create a FastAPI TestClient backed by an isolated SQLite async database."""
    db_path = tmp_path / "test_crisissafe.db"
    engine = create_async_engine(f"sqlite+aiosqlite:///{db_path}")
    session_factory = async_sessionmaker(bind=engine, class_=AsyncSession, expire_on_commit=False)

    async def _init_db() -> None:
        async with engine.begin() as conn:
            await conn.run_sync(Base.metadata.create_all)

    import asyncio

    asyncio.run(_init_db())

    async def _override_db() -> AsyncGenerator[AsyncSession, None]:
        async with session_factory() as session:
            yield session

    def _mock_decode_clerk_token(token: str) -> dict[str, Any]:
        # Test tokens map directly to deterministic claims
        tokens: dict[str, dict[str, Any]] = {
            "citizen-token": {
                "sub": "clerk_citizen_1",
                "email": "citizen@example.com",
                "name": "Citizen One",
            },
            "admin-token": {
                "sub": "clerk_admin_1",
                "email": "admin@example.com",
                "name": "Admin One",
                "public_metadata": {"role": "ADMIN"},
            },
        }
        if token in tokens:
            return tokens[token]
        raise auth_module.HTTPException(status_code=401, detail="Invalid test token")

    monkeypatch.setattr(auth_module, "decode_clerk_token", _mock_decode_clerk_token)
    app.dependency_overrides[get_db_session] = _override_db

    with TestClient(app) as client:
        client.session_factory = session_factory  # type: ignore[attr-defined]
        yield client

    app.dependency_overrides.clear()
    asyncio.run(engine.dispose())


def test_anonymous_incident_submission_and_tracking(test_client: TestClient) -> None:
    resp = test_client.post(
        "/api/v1/incidents",
        data={
            "incident_type": "FLOOD",
            "description": "Water rising rapidly near the central bus stand.",
            "location_text": "Central Bus Stand, Sector 4",
            "idempotency_key": "idem-flood-001",
        },
    )
    assert resp.status_code == 201, resp.text
    body = resp.json()
    assert body["reference"].startswith("INC-")
    assert body["incident_type"] == "FLOOD"
    assert body["status"] == "SUBMITTED"
    assert body["priority"] == "MEDIUM"
    assert body["has_attachment"] is False
    assert "reporter_id" not in body
    assert "storage_key" not in body
    assert len(body["events"]) == 1
    assert body["events"][0]["event_type"] == "SUBMITTED"

    # Idempotency check: same key returns same reference
    dup_resp = test_client.post(
        "/api/v1/incidents",
        data={
            "incident_type": "FLOOD",
            "description": "Water rising rapidly near the central bus stand.",
            "location_text": "Central Bus Stand, Sector 4",
            "idempotency_key": "idem-flood-001",
        },
    )
    assert dup_resp.status_code == 201
    assert dup_resp.json()["reference"] == body["reference"]

    # Public tracking endpoint
    track_resp = test_client.get(f"/api/v1/incidents/{body['reference']}")
    assert track_resp.status_code == 200
    assert track_resp.json()["reference"] == body["reference"]


def test_incident_validation_rejects_short_fields_and_bad_images(test_client: TestClient) -> None:
    bad_desc = test_client.post(
        "/api/v1/incidents",
        data={
            "incident_type": "FIRE",
            "description": "hi",
            "location_text": "Main Street",
        },
    )
    assert bad_desc.status_code == 422

    bad_image = test_client.post(
        "/api/v1/incidents",
        data={
            "incident_type": "FIRE",
            "description": "Smoke coming from warehouse roof.",
            "location_text": "Warehouse District",
        },
        files={"image": ("script.txt", b"not-an-image", "text/plain")},
    )
    assert bad_image.status_code == 422


def test_incident_with_valid_optional_image(test_client: TestClient) -> None:
    resp = test_client.post(
        "/api/v1/incidents",
        data={
            "incident_type": "ACCIDENT",
            "description": "Two-car collision blocking the eastbound lane.",
            "location_text": "Highway 9 Milepost 12",
        },
        files={"image": ("crash.png", b"\x89PNG\r\n\x1a\nfake-png-bytes", "image/png")},
    )
    assert resp.status_code == 201
    body = resp.json()
    assert body["has_attachment"] is True
    assert "storage_key" not in body


def test_rbac_enforcement_and_admin_role_audit(test_client: TestClient) -> None:
    # Unauthenticated access rejected
    assert test_client.get("/api/v1/me").status_code == 401
    assert test_client.get("/api/v1/me/incidents").status_code == 401

    # Citizen syncs and submits own incident
    citizen_headers = {"Authorization": "Bearer citizen-token"}
    me_resp = test_client.get("/api/v1/me", headers=citizen_headers)
    assert me_resp.status_code == 200
    citizen_id = me_resp.json()["id"]
    assert me_resp.json()["role"] == UserRole.CITIZEN.value

    sub_resp = test_client.post(
        "/api/v1/incidents",
        headers=citizen_headers,
        data={
            "incident_type": "MEDICAL",
            "description": "Person collapsed near north gate.",
            "location_text": "North Gate Park",
        },
    )
    assert sub_resp.status_code == 201

    my_inc = test_client.get("/api/v1/me/incidents", headers=citizen_headers)
    assert my_inc.status_code == 200
    assert len(my_inc.json()) == 1

    # Citizen cannot promote roles
    forbidden = test_client.patch(
        f"/api/v1/admin/users/{citizen_id}/role",
        headers=citizen_headers,
        json={"role": "RESPONDER"},
    )
    assert forbidden.status_code == 403

    # Admin promotes citizen to RESPONDER
    admin_headers = {"Authorization": "Bearer admin-token", "X-Admin-Key": "test-admin-key"}
    admin_me = test_client.get("/api/v1/me", headers=admin_headers)
    assert admin_me.status_code == 200
    admin_id = admin_me.json()["id"]

    promote = test_client.patch(
        f"/api/v1/admin/users/{citizen_id}/role",
        headers=admin_headers,
        json={"role": "RESPONDER"},
    )
    assert promote.status_code == 200
    assert promote.json()["role"] == "RESPONDER"

    # Last remaining active admin cannot be demoted
    demote_last = test_client.patch(
        f"/api/v1/admin/users/{admin_id}/role",
        headers=admin_headers,
        json={"role": "CITIZEN"},
    )
    assert demote_last.status_code == 409

    # Verify AuditEvent was persisted
    import asyncio

    async def _check_audit() -> list[AuditEvent]:
        async with test_client.session_factory() as session:  # type: ignore[attr-defined]
            res = await session.execute(
                select(AuditEvent).where(
                    AuditEvent.entity_type == "USER", AuditEvent.entity_id == citizen_id
                )
            )
            return list(res.scalars().all())

    audits = asyncio.run(_check_audit())
    assert len(audits) == 1
    assert audits[0].action == "ROLE_UPDATED"


def test_admin_login_requires_active_admin_and_key(test_client: TestClient) -> None:
    admin = {"Authorization": "Bearer admin-token"}
    key = {"X-Admin-Key": "test-admin-key"}
    unlock = "/api/v1/admin/unlock"
    assert test_client.post(unlock, headers=key).status_code == 401
    assert (
        test_client.post(
            unlock, headers={**key, "Authorization": "Bearer citizen-token"}
        ).status_code
        == 403
    )
    assert (
        test_client.post(unlock, headers={**admin, "X-Admin-Key": "incorrect"}).status_code == 403
    )
    assert test_client.post(unlock, headers={**admin, **key}).status_code == 204
    summary = "/api/v1/admin/analytics/summary"
    assert test_client.get(summary, headers=admin).status_code == 403
    assert test_client.get(summary, headers={**admin, **key}).status_code == 200
